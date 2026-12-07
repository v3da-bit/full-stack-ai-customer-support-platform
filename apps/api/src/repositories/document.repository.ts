import type { Document, DocumentChunk, DocumentStatus, Prisma } from "@prisma/client";
import { BaseRepository } from "./base.repository.js";

export class DocumentRepository extends BaseRepository {
  async findById(id: string, organizationId: string): Promise<Document | null> {
    return this.db.document.findFirst({
      where: { id, organizationId },
      include: { chunks: true },
    });
  }

  async listByOrganization(organizationId: string, status?: DocumentStatus): Promise<Document[]> {
    return this.db.document.findMany({
      where: {
        organizationId,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async create(data: Prisma.DocumentCreateInput): Promise<Document> {
    return this.db.document.create({ data });
  }

  async updateStatus(
    id: string,
    status: DocumentStatus,
    chunkCount?: number,
    errorMessage?: string,
  ): Promise<Document> {
    return this.db.document.update({
      where: { id },
      data: {
        status,
        ...(chunkCount !== undefined ? { chunkCount } : {}),
        ...(errorMessage !== undefined ? { errorMessage } : {}),
      },
    });
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.db.document.deleteMany({
      where: { id, organizationId },
    });
  }

  async createChunks(chunks: Prisma.DocumentChunkCreateManyInput[]): Promise<void> {
    await this.db.documentChunk.createMany({ data: chunks });
  }

  async findChunksByDocument(documentId: string): Promise<DocumentChunk[]> {
    return this.db.documentChunk.findMany({
      where: { documentId },
      orderBy: { chunkIndex: "asc" },
    });
  }
}

export const documentRepository = new DocumentRepository();
