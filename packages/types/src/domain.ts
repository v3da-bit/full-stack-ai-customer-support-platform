/**
 * @module types/domain
 * @description Core domain entity types — NOT database models, NOT API DTOs.
 * These are the pure business domain types used across the application.
 *
 * SEPARATION OF CONCERNS:
 *   - Domain types (here): what the business deals with
 *   - Prisma models (api/prisma): database shape (may include DB-specific fields)
 *   - DTOs (shared/schemas): what the API accepts/returns (may be subsets)
 *
 * This three-layer separation prevents Prisma types leaking into the frontend.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

export enum UserRole {
  CUSTOMER = "CUSTOMER",
  AGENT = "AGENT",
  ADMIN = "ADMIN",
  SUPER_ADMIN = "SUPER_ADMIN", // Platform-level admin (cross-org)
}

export enum UserStatus {
  PENDING_VERIFICATION = "PENDING_VERIFICATION",
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  DEACTIVATED = "DEACTIVATED",
}

export enum TicketStatus {
  OPEN = "OPEN",
  PENDING = "PENDING",
  ASSIGNED = "ASSIGNED",
  WAITING_CUSTOMER = "WAITING_CUSTOMER",
  RESOLVED = "RESOLVED",
  CLOSED = "CLOSED",
}

export enum TicketPriority {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
  URGENT = "URGENT",
  CRITICAL = "CRITICAL",
}

export enum DocumentType {
  PDF = "PDF",
  DOCX = "DOCX",
  TXT = "TXT",
  MARKDOWN = "MARKDOWN",
  CSV = "CSV",
  FAQ = "FAQ",
  URL = "URL",
}

export enum DocumentStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  INDEXED = "INDEXED",
  FAILED = "FAILED",
  DELETED = "DELETED",
}

export enum MessageRole {
  USER = "USER",
  ASSISTANT = "ASSISTANT",
  SYSTEM = "SYSTEM",
  AGENT = "AGENT",
}

export enum ConversationStatus {
  ACTIVE = "ACTIVE",
  ESCALATED = "ESCALATED",
  CLOSED = "CLOSED",
}

export enum NotificationType {
  TICKET_CREATED = "TICKET_CREATED",
  TICKET_ASSIGNED = "TICKET_ASSIGNED",
  TICKET_RESOLVED = "TICKET_RESOLVED",
  TICKET_ESCALATED = "TICKET_ESCALATED",
  MESSAGE_RECEIVED = "MESSAGE_RECEIVED",
  AGENT_JOINED = "AGENT_JOINED",
  DOCUMENT_INDEXED = "DOCUMENT_INDEXED",
  DOCUMENT_FAILED = "DOCUMENT_FAILED",
  MENTION = "MENTION",
}

export enum AuditAction {
  // Auth
  USER_LOGIN = "USER_LOGIN",
  USER_LOGOUT = "USER_LOGOUT",
  USER_LOGIN_FAILED = "USER_LOGIN_FAILED",
  USER_REGISTERED = "USER_REGISTERED",
  PASSWORD_CHANGED = "PASSWORD_CHANGED",
  PASSWORD_RESET_REQUESTED = "PASSWORD_RESET_REQUESTED",
  EMAIL_VERIFIED = "EMAIL_VERIFIED",
  // Users
  USER_CREATED = "USER_CREATED",
  USER_UPDATED = "USER_UPDATED",
  USER_SUSPENDED = "USER_SUSPENDED",
  USER_ROLE_CHANGED = "USER_ROLE_CHANGED",
  // Documents
  DOCUMENT_UPLOADED = "DOCUMENT_UPLOADED",
  DOCUMENT_DELETED = "DOCUMENT_DELETED",
  DOCUMENT_REINDEXED = "DOCUMENT_REINDEXED",
  // Tickets
  TICKET_CREATED = "TICKET_CREATED",
  TICKET_ASSIGNED = "TICKET_ASSIGNED",
  TICKET_CLOSED = "TICKET_CLOSED",
  TICKET_ESCALATED = "TICKET_ESCALATED",
  // Settings
  SETTINGS_CHANGED = "SETTINGS_CHANGED",
  AI_CONFIG_CHANGED = "AI_CONFIG_CHANGED",
  API_KEY_CREATED = "API_KEY_CREATED",
  API_KEY_REVOKED = "API_KEY_REVOKED",
}

export enum OAuthProvider {
  GOOGLE = "GOOGLE",
  GITHUB = "GITHUB",
}

export enum AIProvider {
  OPENAI = "OPENAI",
  ANTHROPIC = "ANTHROPIC",
  GEMINI = "GEMINI",
}

// ─────────────────────────────────────────────────────────────────────────────
// Domain Interfaces
// ─────────────────────────────────────────────────────────────────────────────

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  organizationId: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  customerId: string;
  agentId: string | null;
  organizationId: string;
  conversationId: string | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  slaDeadline: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Document {
  id: string;
  title: string;
  fileType: DocumentType;
  fileSize: number;
  fileUrl: string;
  status: DocumentStatus;
  chunkCount: number;
  organizationId: string;
  uploadedById: string;
  metadata: Record<string, unknown>;
  processingError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  sources: MessageSource[];
  metadata: Record<string, unknown>;
  createdAt: Date;
}

export interface MessageSource {
  documentId: string;
  documentTitle: string;
  chunkContent: string;
  relevanceScore: number;
  pageNumber?: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility Types
// ─────────────────────────────────────────────────────────────────────────────

/** Makes all properties recursively partial — useful for patch operations */
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

/** Makes specified keys required, rest optional */
export type RequireFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

/** Branded type for type-safe IDs */
export type Brand<T, B extends string> = T & { readonly __brand: B };

export type UserId = Brand<string, "UserId">;
export type OrgId = Brand<string, "OrgId">;
export type TicketId = Brand<string, "TicketId">;
export type DocumentId = Brand<string, "DocumentId">;
export type ConversationId = Brand<string, "ConversationId">;

/** Pagination */
export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

/** Standard query filters */
export interface QueryFilters {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  search?: string;
  startDate?: string;
  endDate?: string;
}
