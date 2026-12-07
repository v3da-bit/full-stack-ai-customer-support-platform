import { z } from "zod";
import { getAuth } from "../middleware/auth.middleware.js";
import type { Request, Response } from "express";
import { documentService } from "../services/document.service.js";

export class DocumentController {
  async upload(req: Request, res: Response): Promise<void> {
    const organizationId = getAuth(req).organizationId;
    const document = await documentService.upload(
      organizationId,
      getAuth(req).userId,
      req.file,
      z.object({ url: z.string().url().optional() }).parse(req.body).url,
    );

    res.status(202).json({
      success: true,
      message: "Document queued for processing",
      data: document,
    });
  }

  async list(req: Request, res: Response): Promise<void> {
    const organizationId = getAuth(req).organizationId;
    const documents = await documentService.listDocuments(organizationId);

    res.status(200).json({
      success: true,
      data: documents,
    });
  }

  async getDetails(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Document ID is required" });
      return;
    }
    const organizationId = getAuth(req).organizationId;

    const document = await documentService.getDocumentDetails(id, organizationId);
    res.status(200).json({
      success: true,
      data: document,
    });
  }

  async delete(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Document ID is required" });
      return;
    }
    const organizationId = getAuth(req).organizationId;

    await documentService.deleteDocument(id, organizationId);
    res.status(200).json({
      success: true,
      message: "Document and vector embeddings deleted successfully",
    });
  }
}

export const documentController = new DocumentController();
