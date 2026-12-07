import { type Chat, type Message, type MessageSender, Prisma } from "@prisma/client";
import { BaseRepository } from "./base.repository.js";

export class ChatRepository extends BaseRepository {
  async findById(
    id: string,
    organizationId: string,
  ): Promise<(Chat & { messages: Message[] }) | null> {
    return this.db.chat.findFirst({
      where: { id, organizationId },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }

  async create(organizationId: string, userId: string, title?: string): Promise<Chat> {
    return this.db.chat.create({
      data: {
        organizationId,
        userId,
        title: title ?? "New Support Chat",
      },
    });
  }

  async listByUser(userId: string, organizationId: string): Promise<Chat[]> {
    return this.db.chat.findMany({
      where: { userId, organizationId },
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async addMessage(
    chatId: string,
    sender: MessageSender,
    content: string,
    confidence?: number,
    sources?: Prisma.InputJsonValue,
  ): Promise<Message> {
    const message = await this.db.message.create({
      data: {
        chatId,
        sender,
        content,
        confidence: confidence ?? null,
        sources: sources ? (sources as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });

    await this.db.chat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() },
    });

    return message;
  }

  async markEscalated(chatId: string, ticketId: string): Promise<Chat> {
    return this.db.chat.update({
      where: { id: chatId },
      data: {
        isEscalated: true,
        ticketId,
      },
    });
  }
}

export const chatRepository = new ChatRepository();
