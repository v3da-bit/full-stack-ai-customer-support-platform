import { readFile } from "node:fs/promises";
import pdf from "pdf-parse/lib/pdf-parse.js";
import mammoth from "mammoth";
import { chunkText, deleteVectors, indexChunks } from "@ai-support/config/knowledge";
import type { DocumentProcessingJob } from "@ai-support/types";
import { prisma } from "../config/database.js";
import { fetchPublicUrl } from "./fetch-public-url.js";

export async function processDocument(job: DocumentProcessingJob): Promise<void> {
  const doc = await prisma.document.findFirst({
    where: { id: job.documentId, organizationId: job.organizationId },
  });
  if (!doc || doc.status === "INDEXED") {
    return;
  }
  await prisma.document.update({
    where: { id: doc.id },
    data: { status: "PROCESSING", errorMessage: null },
  });
  try {
    let text: string;
    if (doc.type === "URL") {
      text = (await fetchPublicUrl(doc.fileKey))
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ");
    } else {
      const buffer = await readFile(doc.fileKey);
      if (doc.type === "PDF") {
        text = (await pdf(buffer)).text;
      } else if (doc.type === "DOCX") {
        text = (await mammoth.extractRawText({ buffer })).value;
      } else {
        text = buffer.toString("utf8");
      }
    }
    if (text.length > 2_000_000) {
      throw new Error("Extracted document exceeds 2 million characters");
    }
    const chunks = chunkText(
      text,
      Number(process.env.RAG_CHUNK_SIZE ?? 1000),
      Number(process.env.RAG_CHUNK_OVERLAP ?? 200),
    );
    if (!chunks.length) {
      throw new Error(
        "Document contains no extractable text; scanned PDFs require OCR before upload",
      );
    }
    await deleteVectors(doc.organizationId, doc.id);
    const vectorIds = await indexChunks(doc.organizationId, doc.id, chunks);
    await prisma.$transaction(async (tx) => {
      await tx.documentChunk.deleteMany({ where: { documentId: doc.id } });
      await tx.documentChunk.createMany({
        data: chunks.map((content, chunkIndex) => ({
          documentId: doc.id,
          chunkIndex,
          content,
          tokenCount: Math.ceil(content.length / 4),
          vectorId: vectorIds[chunkIndex] ?? null,
        })),
      });
      await tx.document.update({
        where: { id: doc.id },
        data: { status: "INDEXED", chunkCount: chunks.length, errorMessage: null },
      });
    });
  } catch (error) {
    await prisma.document.updateMany({
      where: { id: doc.id },
      data: {
        status: "FAILED",
        errorMessage: error instanceof Error ? error.message : "Document processing failed",
      },
    });
    throw error;
  }
}
