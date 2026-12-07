import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { fileURLToPath } from "node:url";
import type { DocumentType } from "@prisma/client";
import { deleteVectors } from "@ai-support/config/knowledge";
import { prisma } from "../config/database.js";
import { documentQueue } from "../config/queues.js";
import { AppError } from "../utils/errors.js";

const uploadRoot =
  process.env.UPLOAD_ROOT ?? fileURLToPath(new URL("../../../../uploads/", import.meta.url));
const types: Record<string, DocumentType> = {
  ".pdf": "PDF",
  ".docx": "DOCX",
  ".txt": "TXT",
  ".md": "MARKDOWN",
  ".csv": "CSV",
};
export class DocumentService {
  async upload(
    organizationId: string,
    uploadedById: string,
    file?: Express.Multer.File,
    url?: string,
  ) {
    if (!file && !url) {
      throw new AppError("Choose a document or enter a public URL", 400, "FILE_REQUIRED");
    }
    const type = file ? types[extname(file.originalname).toLowerCase()] : "URL";
    if (!type) {
      throw new AppError("Supported files: PDF, DOCX, TXT, Markdown, CSV", 400, "FILE_TYPE");
    }
    if (url) {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
        throw new AppError("Invalid public URL", 400, "URL_INVALID");
      }
    }
    const id = randomUUID();
    const fileKey = file ? resolve(uploadRoot, id) : (url ?? "");
    if (file) {
      await mkdir(uploadRoot, { recursive: true });
      await writeFile(fileKey, file.buffer);
    }
    try {
      const document = await prisma.$transaction(async (tx) => {
        // Serialize uploads for this organization so concurrent uploads cannot bypass limits.
        await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${organizationId} FOR UPDATE`;
        const org = await tx.organization.findUniqueOrThrow({ where: { id: organizationId } });
        if ((await tx.document.count({ where: { organizationId } })) >= org.maxDocs) {
          throw new AppError("Document limit reached", 400, "LIMIT_EXCEEDED");
        }
        return tx.document.create({
          data: {
            id,
            organizationId,
            title: file?.originalname ?? url ?? "Document",
            fileKey,
            fileSize: file?.size ?? 0,
            mimeType: file?.mimetype ?? "text/html",
            type,
          },
        });
      });
      try {
        await documentQueue.add(
          "ingest",
          { documentId: id, organizationId, fileUrl: fileKey, fileType: type, uploadedById },
          { jobId: id },
        );
      } catch {
        await prisma.document.update({
          where: { id },
          data: {
            status: "FAILED",
            errorMessage: "Unable to queue document. Retry when the worker service is available.",
          },
        });
        throw new AppError("Document could not be queued", 503, "QUEUE_UNAVAILABLE");
      }
      return document;
    } catch (error) {
      if (file && !(await prisma.document.findUnique({ where: { id } }))) {
        await unlink(fileKey).catch(() => undefined);
      }
      throw error;
    }
  }
  async listDocuments(organizationId: string) {
    return prisma.document.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        type: true,
        fileSize: true,
        status: true,
        errorMessage: true,
        chunkCount: true,
        createdAt: true,
      },
    });
  }
  async getDocumentDetails(id: string, organizationId: string) {
    const doc = await prisma.document.findFirst({ where: { id, organizationId } });
    if (!doc) {
      throw new AppError("Document not found", 404, "DOCUMENT_NOT_FOUND");
    }
    return doc;
  }
  async retry(id: string, organizationId: string, uploadedById: string) {
    const doc = await this.getDocumentDetails(id, organizationId);
    if (doc.status !== "FAILED") {
      throw new AppError("Only failed documents can be retried", 409, "DOCUMENT_BUSY");
    }
    const job = await documentQueue.getJob(id);
    if (job && (await job.isActive())) {
      throw new AppError("Processing is still active", 409, "DOCUMENT_BUSY");
    }
    if (job) {
      await job.remove();
    }
    await prisma.document.update({
      where: { id },
      data: { status: "PENDING", errorMessage: null },
    });
    try {
      await documentQueue.add(
        "ingest",
        { documentId: id, organizationId, uploadedById, fileUrl: doc.fileKey, fileType: doc.type },
        { jobId: id },
      );
    } catch (error) {
      await prisma.document.update({ where: { id }, data: { status: "FAILED" } });
      throw error;
    }
  }
  async deleteDocument(id: string, organizationId: string) {
    const doc = await this.getDocumentDetails(id, organizationId);
    const job = await documentQueue.getJob(id);
    if (job && (await job.isActive())) {
      throw new AppError(
        "Wait for document processing to finish before deleting",
        409,
        "DOCUMENT_BUSY",
      );
    }
    if (job) {
      await job.remove();
    }
    await deleteVectors(organizationId, id);
    await prisma.document.delete({ where: { id } });
    if (doc.type !== "URL") {
      await unlink(doc.fileKey).catch(() => undefined);
    }
  }
}
export const documentService = new DocumentService();
