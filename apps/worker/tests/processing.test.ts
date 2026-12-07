import { describe, it, expect, vi, beforeEach } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  update: vi.fn(),
  failure: vi.fn(),
  remove: vi.fn(),
  create: vi.fn(),
  index: vi.fn(),
  vectors: vi.fn(),
  email: vi.fn(),
  user: vi.fn(),
  notification: vi.fn(),
}));
vi.mock("../src/config/database.js", () => {
  const db = {
    document: { findFirst: mocks.find, update: mocks.update, updateMany: mocks.failure },
    documentChunk: { deleteMany: mocks.remove, createMany: mocks.create },
    user: { findFirst: mocks.user },
    notification: { upsert: mocks.notification, create: mocks.notification },
  };
  return { prisma: { ...db, $transaction: (fn: (db: unknown) => unknown) => fn(db) } };
});
vi.mock("@ai-support/config/knowledge", async (original) => ({
  ...(await original<object>()),
  indexChunks: mocks.index,
  deleteVectors: mocks.vectors,
}));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: mocks.email }) } }));
import { processDocument } from "../src/processors/document.processor.js";
import { isPublicAddress, fetchPublicUrl } from "../src/processors/fetch-public-url.js";
import { sendEmail } from "../src/processors/email.processor.js";
import { sendNotification } from "../src/processors/notification.processor.js";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.index.mockResolvedValue(["vector-0"]);
  mocks.update.mockResolvedValue({});
  mocks.vectors.mockResolvedValue(undefined);
});
describe("document processing", () => {
  it("persists actual extracted text and marks indexed only after vector success", async () => {
    const dir = await mkdtemp(join(tmpdir(), "support-ingestion-"));
    const path = join(dir, "test.txt");
    try {
      await writeFile(path, "The support desk is open from 9am to 5pm.");
      mocks.find.mockResolvedValue({
        id: "doc",
        organizationId: "org",
        fileKey: path,
        type: "TXT",
        status: "PENDING",
      });
      await processDocument({
        documentId: "doc",
        organizationId: "org",
        fileUrl: path,
        fileType: "TXT",
        uploadedById: "user",
      });
      expect(mocks.index).toHaveBeenCalledWith("org", "doc", [
        "The support desk is open from 9am to 5pm.",
      ]);
      expect(mocks.create.mock.calls[0][0].data[0].content).toContain("9am to 5pm");
      expect(mocks.update.mock.calls.at(-1)?.[0].data.status).toBe("INDEXED");
      mocks.index.mockRejectedValueOnce(new Error("Quota exceeded"));
      await expect(
        processDocument({
          documentId: "doc",
          organizationId: "org",
          fileUrl: path,
          fileType: "TXT",
          uploadedById: "user",
        }),
      ).rejects.toThrow("Quota exceeded");
      expect(mocks.failure.mock.calls.at(-1)?.[0].data).toEqual({
        status: "FAILED",
        errorMessage: "Quota exceeded",
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("does not reprocess completed or deleted documents", async () => {
    const job = {
      documentId: "doc",
      organizationId: "org",
      fileUrl: "",
      fileType: "TXT",
      uploadedById: "user",
    };
    mocks.find.mockResolvedValue(null);
    await processDocument(job);
    expect(mocks.index).not.toHaveBeenCalled();
    mocks.find.mockResolvedValue({ status: "INDEXED" });
    await processDocument(job);
    expect(mocks.index).not.toHaveBeenCalled();
  });
  it("blocks private, loopback, link-local, and mapped IPv6 destinations", async () => {
    for (const address of [
      "127.0.0.1",
      "10.0.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "::1",
      "::ffff:127.0.0.1",
      "fc00::1",
    ])
      expect(isPublicAddress(address)).toBe(false);
    expect(isPublicAddress("8.8.8.8")).toBe(true);
    await expect(fetchPublicUrl("file:///etc/passwd")).rejects.toThrow();
    await expect(fetchPublicUrl("http://127.0.0.1/private")).rejects.toThrow("Private");
  });
});
describe("background delivery", () => {
  it("sends SMTP messages and propagates delivery failure", async () => {
    const job = {
      to: "user@example.test",
      subject: "Password reset",
      template: "password_reset" as const,
      context: { link: "https://example.test/reset" },
    };
    await sendEmail(job);
    expect(mocks.email.mock.calls[0][0].text).toContain(job.context.link);
    mocks.email.mockRejectedValueOnce(new Error("SMTP unavailable"));
    await expect(sendEmail(job)).rejects.toThrow("SMTP unavailable");
  });
  it("persists notifications idempotently only for a matching tenant user", async () => {
    const job = {
      userId: "user",
      organizationId: "org",
      type: "ticket",
      title: "Assigned",
      message: "Ticket assigned",
    };
    mocks.user.mockResolvedValue(null);
    await sendNotification(job, "job");
    expect(mocks.notification).not.toHaveBeenCalled();
    mocks.user.mockResolvedValue({ id: "user" });
    await sendNotification(job, "job");
    expect(mocks.notification.mock.calls[0][0].where).toEqual({ id: "job" });
  });
});
