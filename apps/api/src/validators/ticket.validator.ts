import { z } from "zod";
import { TicketPriority, TicketStatus } from "@prisma/client";

export const createTicketSchema = z.object({
  title: z.string().trim().max(200).min(3, "Title must be at least 3 characters"),
  description: z.string().trim().max(20000).min(10, "Description must be at least 10 characters"),
  priority: z.nativeEnum(TicketPriority).optional(),
});

export const replyTicketSchema = z.object({
  content: z.string().trim().max(20000).min(1, "Reply content cannot be empty"),
  isInternal: z.boolean().optional(),
});

export const assignAgentSchema = z.object({
  agentId: z.string().uuid("Invalid agent ID"),
});

export const updateTicketStatusSchema = z.object({
  status: z.nativeEnum(TicketStatus),
});
