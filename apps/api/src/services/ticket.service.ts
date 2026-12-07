import type { TicketPriority, TicketStatus } from "@prisma/client";
import { prisma } from "../config/database.js";
import { notificationQueue, emailQueue } from "../config/queues.js";
import { logger } from "../config/logger.js";
import type { TokenPayload } from "./auth.service.js";
import { AppError } from "../utils/errors.js";

export class TicketService {
  async createTicket(data: {
    organizationId: string;
    customerId: string;
    title: string;
    description: string;
    priority?: TicketPriority;
  }) {
    const priority = data.priority ?? "MEDIUM";
    const hours = { CRITICAL: 1, URGENT: 4, HIGH: 8, MEDIUM: 24, LOW: 72 }[priority];
    const ticket = await prisma.ticket.create({
      data: { ...data, priority, slaDueDate: new Date(Date.now() + hours * 3600000) },
    });
    const customer = await prisma.user.findUniqueOrThrow({ where: { id: data.customerId } });
    await emailQueue
      .add("ticket-created", {
        to: customer.email,
        subject: `Support ticket #${ticket.ticketNumber} created`,
        template: "ticket_created",
        context: { title: ticket.title },
      })
      .catch((error: unknown) => logger.error("Ticket email enqueue failed", { error }));
    return ticket;
  }
  async listTickets(
    user: TokenPayload,
    filters: { status?: TicketStatus; priority?: TicketPriority },
  ) {
    return prisma.ticket.findMany({
      where: {
        organizationId: user.organizationId,
        ...(user.role === "CUSTOMER" ? { customerId: user.userId } : {}),
        ...filters,
      },
      include: {
        customer: { select: { firstName: true, lastName: true, email: true } },
        assignedAgent: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    });
  }
  async getTicketDetails(id: string, user: TokenPayload) {
    const ticket = await prisma.ticket.findFirst({
      where: {
        id,
        organizationId: user.organizationId,
        ...(user.role === "CUSTOMER" ? { customerId: user.userId } : {}),
      },
      include: {
        customer: { select: { firstName: true, lastName: true, email: true } },
        messages: {
          where: user.role === "CUSTOMER" ? { isInternal: false } : {},
          include: { sender: { select: { firstName: true, lastName: true, role: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!ticket) {
      throw new AppError("Ticket not found", 404, "TICKET_NOT_FOUND");
    }
    return ticket;
  }
  async assignAgent(id: string, user: TokenPayload, agentId: string) {
    await this.getTicketDetails(id, user);
    const agent = await prisma.user.findFirst({
      where: {
        id: agentId,
        organizationId: user.organizationId,
        role: { in: ["AGENT", "ADMIN", "SUPER_ADMIN"] },
        isActive: true,
      },
    });
    if (!agent) {
      throw new AppError("Select an active agent in this organization", 400, "INVALID_AGENT");
    }
    const ticket = await prisma.ticket.update({
      where: { id },
      data: { assignedAgentId: agentId, status: "ASSIGNED", resolvedAt: null, closedAt: null },
    });
    await notificationQueue
      .add("ticket-assigned", {
        userId: agentId,
        organizationId: user.organizationId,
        type: "ticket_assigned",
        title: "Ticket assigned",
        message: ticket.title,
        link: `/tickets?id=${id}`,
      })
      .catch((error: unknown) => logger.error("Notification enqueue failed", { error }));
    return ticket;
  }
  async addReply(id: string, user: TokenPayload, content: string, isInternal = false) {
    const ticket = await this.getTicketDetails(id, user);
    if (user.role === "CUSTOMER" && isInternal) {
      throw new AppError("Customers cannot create internal notes", 403, "FORBIDDEN");
    }
    if (ticket.status === "CLOSED") {
      throw new AppError("Reopen the ticket before replying", 409, "TICKET_CLOSED");
    }
    return prisma.$transaction(async (tx) => {
      const message = await tx.ticketMessage.create({
        data: { ticketId: id, senderId: user.userId, content, isInternal },
        include: { sender: { select: { firstName: true, lastName: true, role: true } } },
      });
      await tx.ticket.update({
        where: { id },
        data: {
          updatedAt: new Date(),
          ...(!isInternal
            ? { status: user.role === "CUSTOMER" ? "OPEN" : "WAITING_CUSTOMER", resolvedAt: null }
            : {}),
        },
      });
      return message;
    });
  }
  async updateStatus(id: string, user: TokenPayload, status: TicketStatus) {
    await this.getTicketDetails(id, user);
    return prisma.ticket.update({
      where: { id },
      data: {
        status,
        resolvedAt: status === "RESOLVED" ? new Date() : null,
        closedAt: status === "CLOSED" ? new Date() : null,
      },
    });
  }
}
export const ticketService = new TicketService();
