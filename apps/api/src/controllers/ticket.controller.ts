import {
  createTicketSchema,
  assignAgentSchema,
  replyTicketSchema,
  updateTicketStatusSchema,
} from "../validators/ticket.validator.js";
import { getAuth } from "../middleware/auth.middleware.js";
import { z } from "zod";
import type { Request, Response } from "express";
import { ticketService } from "../services/ticket.service.js";
import { TicketStatus, TicketPriority } from "@prisma/client";

export class TicketController {
  async createTicket(req: Request, res: Response): Promise<void> {
    const customerId = getAuth(req).userId;

    const body = createTicketSchema.parse(req.body);
    const ticket = await ticketService.createTicket({
      organizationId: getAuth(req).organizationId,
      customerId,
      title: body.title,
      description: body.description,
      ...(body.priority ? { priority: body.priority } : {}),
    });

    res.status(201).json({
      success: true,
      message: "Support ticket created successfully",
      data: ticket,
    });
  }

  async listTickets(req: Request, res: Response): Promise<void> {
    const status = z.nativeEnum(TicketStatus).optional().parse(req.query.status);
    const priority = z.nativeEnum(TicketPriority).optional().parse(req.query.priority);

    const filters: { status?: TicketStatus; priority?: TicketPriority } = {};
    if (status) {
      filters.status = status;
    }
    if (priority) {
      filters.priority = priority;
    }

    const tickets = await ticketService.listTickets(getAuth(req), filters);
    res.status(200).json({
      success: true,
      data: tickets,
    });
  }

  async getTicketDetails(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Ticket ID is required" });
      return;
    }

    const ticket = await ticketService.getTicketDetails(id, getAuth(req));
    res.status(200).json({
      success: true,
      data: ticket,
    });
  }

  async assignAgent(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Ticket ID is required" });
      return;
    }
    const { agentId } = assignAgentSchema.parse(req.body);

    const ticket = await ticketService.assignAgent(id, getAuth(req), agentId);
    res.status(200).json({
      success: true,
      message: "Ticket assigned to agent",
      data: ticket,
    });
  }

  async addReply(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Ticket ID is required" });
      return;
    }
    const { content, isInternal } = replyTicketSchema.parse(req.body);

    const message = await ticketService.addReply(id, getAuth(req), content, isInternal);
    res.status(201).json({
      success: true,
      message: "Reply added to ticket",
      data: message,
    });
  }

  async updateStatus(req: Request, res: Response): Promise<void> {
    const id = req.params.id as string;
    if (!id) {
      res.status(400).json({ success: false, message: "Ticket ID is required" });
      return;
    }
    const { status } = updateTicketStatusSchema.parse(req.body);

    const ticket = await ticketService.updateStatus(id, getAuth(req), status);
    res.status(200).json({
      success: true,
      message: `Ticket status updated to ${status}`,
      data: ticket,
    });
  }
}

export const ticketController = new TicketController();
