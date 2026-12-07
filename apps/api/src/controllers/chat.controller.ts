import { sendMessageSchema } from "../validators/chat.validator.js";
import { getAuth } from "../middleware/auth.middleware.js";
import type { Request, Response } from "express";
import { chatService } from "../services/chat.service.js";

export class ChatController {
  async sendMessage(req: Request, res: Response): Promise<void> {
    const { chatId, message } = sendMessageSchema.parse(req.body);
    const organizationId = getAuth(req).organizationId;
    const userId = getAuth(req).userId;

    const result = await chatService.sendMessage({
      ...(chatId ? { chatId } : {}),
      organizationId,
      userId,
      userMessage: message,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  }

  async getChatHistory(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Chat ID is required" });
      return;
    }
    const organizationId = getAuth(req).organizationId;

    const chat = await chatService.getChatHistory(id, organizationId, getAuth(req).userId);
    res.status(200).json({
      success: true,
      data: chat,
    });
  }
}

export const chatController = new ChatController();
