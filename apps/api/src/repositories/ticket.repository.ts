import { type Ticket, type TicketMessage, TicketStatus, TicketPriority } from "@prisma/client";
import { BaseRepository } from "./base.repository.js";

export class TicketRepository extends BaseRepository {
  async findById(
    id: string,
    organizationId: string,
  ): Promise<
    | (Ticket & {
        messages: TicketMessage[];
        customer: { firstName: string; lastName: string; email: string };
      })
    | null
  > {
    return this.db.ticket.findFirst({
      where: { id, organizationId },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        assignedAgent: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        messages: {
          include: {
            sender: {
              select: { id: true, firstName: true, lastName: true, role: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }

  async create(data: {
    organizationId: string;
    customerId: string;
    title: string;
    description: string;
    priority?: TicketPriority;
    slaDueDate?: Date;
  }): Promise<Ticket> {
    return this.db.ticket.create({
      data: {
        organizationId: data.organizationId,
        customerId: data.customerId,
        title: data.title,
        description: data.description,
        priority: data.priority ?? TicketPriority.MEDIUM,
        slaDueDate: data.slaDueDate ?? null,
      },
    });
  }

  async listByOrganization(
    organizationId: string,
    filters?: { status?: TicketStatus; priority?: TicketPriority; assignedAgentId?: string },
  ): Promise<Ticket[]> {
    return this.db.ticket.findMany({
      where: {
        organizationId,
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.priority ? { priority: filters.priority } : {}),
        ...(filters?.assignedAgentId ? { assignedAgentId: filters.assignedAgentId } : {}),
      },
      include: {
        customer: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        assignedAgent: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async assignAgent(ticketId: string, organizationId: string, agentId: string): Promise<Ticket> {
    return this.db.ticket.update({
      where: { id: ticketId },
      data: {
        assignedAgentId: agentId,
        status: TicketStatus.ASSIGNED,
      },
    });
  }

  async updateStatus(ticketId: string, status: TicketStatus): Promise<Ticket> {
    return this.db.ticket.update({
      where: { id: ticketId },
      data: {
        status,
        ...(status === TicketStatus.RESOLVED ? { resolvedAt: new Date() } : {}),
        ...(status === TicketStatus.CLOSED ? { closedAt: new Date() } : {}),
      },
    });
  }

  async addMessage(
    ticketId: string,
    senderId: string,
    content: string,
    isInternal = false,
  ): Promise<TicketMessage> {
    return this.db.ticketMessage.create({
      data: {
        ticketId,
        senderId,
        content,
        isInternal,
      },
    });
  }
}

export const ticketRepository = new TicketRepository();
