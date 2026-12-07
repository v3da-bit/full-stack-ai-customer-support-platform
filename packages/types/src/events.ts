/**
 * @module types/events
 * @description Socket.IO and internal event types.
 * Defining event types prevents typos in event names and ensures
 * the server and client agree on the payload shape.
 */

import type { TicketStatus, TicketPriority } from "./domain.js";

// ─────────────────────────────────────────────────────────────────────────────
// Socket.IO Event Names
// ─────────────────────────────────────────────────────────────────────────────

export const SOCKET_EVENTS = {
  // Connection lifecycle
  CONNECT: "connect",
  DISCONNECT: "disconnect",
  ERROR: "error",

  // Room management
  JOIN_CONVERSATION: "room:join:conversation",
  LEAVE_CONVERSATION: "room:leave:conversation",
  JOIN_TICKET: "room:join:ticket",
  LEAVE_TICKET: "room:leave:ticket",

  // AI Chat streaming
  CHAT_SEND: "chat:send",
  CHAT_STREAM_START: "chat:stream:start",
  CHAT_STREAM_TOKEN: "chat:stream:token",
  CHAT_STREAM_SOURCES: "chat:stream:sources",
  CHAT_STREAM_DONE: "chat:stream:done",
  CHAT_STREAM_ERROR: "chat:stream:error",

  // Typing
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",

  // Tickets
  TICKET_CREATED: "ticket:created",
  TICKET_UPDATED: "ticket:updated",
  TICKET_ASSIGNED: "ticket:assigned",
  TICKET_CLOSED: "ticket:closed",
  TICKET_MESSAGE: "ticket:message",

  // Notifications
  NOTIFICATION: "notification",

  // Presence
  USER_ONLINE: "user:online",
  USER_OFFLINE: "user:offline",
  AGENT_AVAILABLE: "agent:available",
  AGENT_UNAVAILABLE: "agent:unavailable",
} as const;

export type SocketEvent = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

// ─────────────────────────────────────────────────────────────────────────────
// Socket Payload Types
// ─────────────────────────────────────────────────────────────────────────────

export interface ChatSendPayload {
  conversationId?: string;
  content: string;
  attachmentUrls?: string[];
}

export interface ChatStreamTokenPayload {
  messageId: string;
  token: string;
}

export interface ChatStreamDonePayload {
  messageId: string;
  conversationId: string;
  fullContent: string;
  sources: Array<{
    documentId: string;
    documentTitle: string;
    relevanceScore: number;
    chunkContent: string;
  }>;
  suggestedQuestions: string[];
  wasEscalated: boolean;
  ticketId?: string;
}

export interface TicketUpdatePayload {
  ticketId: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  agentId?: string | null;
}

export interface TypingPayload {
  conversationId: string;
  userId: string;
  userName: string;
}

export interface NotificationPayload {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Internal Job Queue Event Types
// ─────────────────────────────────────────────────────────────────────────────

export interface DocumentProcessingJob {
  documentId: string;
  organizationId: string;
  fileUrl: string;
  fileType: string;
  uploadedById: string;
}

export interface EmailJob {
  to: string;
  subject: string;
  template:
    "email_verification" | "password_reset" | "ticket_created" | "ticket_assigned" | "welcome";
  context: Record<string, unknown>;
}

export interface NotificationJob {
  userId: string;
  organizationId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}
