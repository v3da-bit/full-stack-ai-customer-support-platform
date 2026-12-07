/**
 * @module types/api
 * @description HTTP API contract types — request/response shapes.
 * These are what the API literally accepts and returns over the wire.
 */

import type {
  UserRole,
  UserStatus,
  TicketStatus,
  TicketPriority,
  MessageRole,
  MessageSource,
  AIProvider,
} from "./domain.js";

// ─────────────────────────────────────────────────────────────────────────────
// Response Envelope
// ─────────────────────────────────────────────────────────────────────────────

export interface ApiSuccess<T = unknown> {
  success: true;
  data: T;
  message?: string;
  timestamp: string;
  requestId?: string;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
    stack?: string; // dev only
  };
  timestamp: string;
  requestId?: string;
}

export type ApiResponse<T = unknown> = ApiSuccess<T> | ApiError;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedApiResponse<T> extends ApiSuccess<T[]> {
  meta: PaginationMeta;
}

// ─────────────────────────────────────────────────────────────────────────────
// Auth DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface AuthTokens {
  accessToken: string;
  expiresIn: number; // seconds
  tokenType: "Bearer";
}

export interface JwtPayload {
  sub: string; // userId
  email: string;
  role: UserRole;
  orgId: string;
  type: "access" | "refresh" | "email_verify" | "password_reset";
  iat: number;
  exp: number;
  jti: string; // unique token ID (for blacklisting)
}

// ─────────────────────────────────────────────────────────────────────────────
// User DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  organizationId: string;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  memberCount: number;
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Chat & Message DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface MessageDto {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  sources: MessageSource[];
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  userId: string;
  organizationId: string;
  title: string | null;
  status: string;
  messageCount: number;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface ChatStreamChunk {
  type: "token" | "sources" | "suggested_questions" | "done" | "error";
  content?: string;
  sources?: MessageSource[];
  suggestedQuestions?: string[];
  messageId?: string;
  error?: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Ticket DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface TicketDto {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  customerId: string;
  customer: Pick<UserDto, "id" | "displayName" | "email" | "avatarUrl">;
  agentId: string | null;
  agent: Pick<UserDto, "id" | "displayName" | "email" | "avatarUrl"> | null;
  organizationId: string;
  conversationId: string | null;
  messageCount: number;
  resolvedAt: string | null;
  slaDeadline: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Document DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface DocumentDto {
  id: string;
  title: string;
  fileType: string;
  fileSize: number;
  status: string;
  chunkCount: number;
  organizationId: string;
  uploadedBy: Pick<UserDto, "id" | "displayName">;
  processingError: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// AI Config DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface AISettingsDto {
  id: string;
  organizationId: string;
  provider: AIProvider;
  model: string;
  embeddingModel: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  confidenceThreshold: number;
  maxRetrievalResults: number;
  updatedAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Analytics DTOs
// ─────────────────────────────────────────────────────────────────────────────

export interface DashboardStatsDto {
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  avgResolutionTimeHours: number;
  aiResolutionRate: number; // % resolved without human
  totalConversations: number;
  activeUsers: number;
  documentsIndexed: number;
  aiCostUsd: number;
}
