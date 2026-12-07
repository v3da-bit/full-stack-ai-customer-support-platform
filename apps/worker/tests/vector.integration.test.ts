import { describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe.skipIf(!process.env.TEST_DATABASE_URL)("real database + Chroma ingestion contract", () => {
  it("indexes extracted text, retrieves tenant vectors, deletes vectors, and persists failures", async () => {
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    process.env.OPENAI_API_KEY = "sk-contract-test";
    const { prisma } = await import("../src/config/database.js");
    const { processDocument } = await import("../src/processors/document.processor.js");
    const { retrieve, deleteVectors, collection } = await import("@ai-support/config/knowledge");
    const nativeFetch = globalThis.fetch;
    // Deterministic embedding provider; Chroma and PostgreSQL are real in this contract test.
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (String(url).startsWith("https://api.openai.com/")) {
        const request = JSON.parse(String(options?.body));
        return Response.json({
          data: request.input.map((_: string, index: number) => ({ index, embedding: [1, 0, 0] })),
        });
      }
      return nativeFetch(url, options);
    });
    const org = await prisma.organization.create({
      data: { name: "Vector contract test", slug: randomUUID() },
    });
    const foreign = await prisma.organization.create({
      data: { name: "Other vector tenant", slug: randomUUID() },
    });
    const dir = await mkdtemp(join(tmpdir(), "support-vector-"));
    try {
      const path = join(dir, "policy.txt");
      await writeFile(path, "Refund requests must be submitted within 30 days.");
      const doc = await prisma.document.create({
        data: {
          organizationId: org.id,
          title: "Refund policy",
          fileKey: path,
          fileSize: 60,
          type: "TXT",
          mimeType: "text/plain",
        },
      });
      await processDocument({
        documentId: doc.id,
        organizationId: org.id,
        fileUrl: path,
        fileType: "TXT",
        uploadedById: "test",
      });
      const indexed = await prisma.document.findUniqueOrThrow({
        where: { id: doc.id },
        include: { chunks: true },
      });
      expect(indexed.status).toBe("INDEXED");
      expect(indexed.chunks[0]?.content).toContain("30 days");
      const results = await retrieve(org.id, "refund window");
      expect(results[0]?.vectorId).toBe(`${doc.id}-0`);
      expect(results[0]?.score).toBeCloseTo(1);
      expect(await retrieve(foreign.id, "refund window")).toEqual([]);
      await deleteVectors(org.id, doc.id);
      expect(await retrieve(org.id, "refund window")).toEqual([]);
      const invalid = await prisma.document.create({
        data: {
          organizationId: org.id,
          title: "Missing file",
          fileKey: join(dir, "missing.txt"),
          fileSize: 10,
          type: "TXT",
          mimeType: "text/plain",
        },
      });
      await expect(
        processDocument({
          documentId: invalid.id,
          organizationId: org.id,
          fileUrl: invalid.fileKey,
          fileType: "TXT",
          uploadedById: "test",
        }),
      ).rejects.toThrow();
      expect((await prisma.document.findUniqueOrThrow({ where: { id: invalid.id } })).status).toBe(
        "FAILED",
      );
    } finally {
      for (const organization of [org, foreign]) {
        await collection(organization.id);
        await nativeFetch(
          `${process.env.CHROMA_URL ?? "http://localhost:8000"}/api/v2/tenants/default_tenant/databases/default_database/collections/org-${organization.id}`,
          { method: "DELETE" },
        );
      }
      fetch.mockRestore();
      await prisma.organization.deleteMany({ where: { id: { in: [org.id, foreign.id] } } });
      await prisma.$disconnect();
      await rm(dir, { recursive: true, force: true });
    }
  }, 30000);
});
