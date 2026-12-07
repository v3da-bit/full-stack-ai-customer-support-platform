/**
 * @module config/constants
 * @description Application-wide constants shared between all apps.
 * These are compile-time constants — values that NEVER change per environment.
 * Runtime config (env vars) lives in each app's own config/env.ts.
 */

// ─────────────────────────────────────────────────────────────────────────────
// API
// ─────────────────────────────────────────────────────────────────────────────

export const API = {
  VERSION: "v1",
  PREFIX: "/api/v1",
  TIMEOUT_MS: 30_000,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Auth
// ─────────────────────────────────────────────────────────────────────────────

export const AUTH = {
  ACCESS_TOKEN_EXPIRY: "15m",
  REFRESH_TOKEN_EXPIRY: "7d",
  EMAIL_VERIFICATION_EXPIRY: "24h",
  PASSWORD_RESET_EXPIRY: "1h",
  BCRYPT_ROUNDS: 12,
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION_MINUTES: 15,
  REFRESH_TOKEN_COOKIE_NAME: "ai_support_refresh",
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Pagination
// ─────────────────────────────────────────────────────────────────────────────

export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// File Uploads
// ─────────────────────────────────────────────────────────────────────────────

export const UPLOAD = {
  MAX_DOCUMENT_SIZE_MB: 50,
  MAX_DOCUMENT_SIZE_BYTES: 50 * 1024 * 1024,
  MAX_IMAGE_SIZE_MB: 5,
  MAX_IMAGE_SIZE_BYTES: 5 * 1024 * 1024,
  ALLOWED_DOCUMENT_MIME_TYPES: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "text/markdown",
    "text/csv",
  ] as const,
  ALLOWED_DOCUMENT_EXTENSIONS: [".pdf", ".docx", ".txt", ".md", ".markdown", ".csv"] as const,
  ALLOWED_IMAGE_MIME_TYPES: ["image/jpeg", "image/png", "image/webp", "image/gif"] as const,
  ALLOWED_IMAGE_EXTENSIONS: [".jpg", ".jpeg", ".png", ".webp", ".gif"] as const,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// RAG / AI
// ─────────────────────────────────────────────────────────────────────────────

export const RAG = {
  CHUNK_SIZE: 1000,
  CHUNK_OVERLAP: 200,
  MAX_RETRIEVAL_RESULTS: 5,
  MIN_CONFIDENCE_THRESHOLD: 0.7,
  MIN_CHUNK_LENGTH: 50,
  MAX_CONTEXT_TOKENS: 8000,
} as const;

export const AI_MODELS = {
  OPENAI: {
    DEFAULT: "gpt-4o-mini",
    PREMIUM: "gpt-4o",
    EMBEDDING: "text-embedding-3-large",
  },
  ANTHROPIC: {
    DEFAULT: "claude-3-5-haiku-20241022",
    PREMIUM: "claude-3-5-sonnet-20241022",
  },
  GEMINI: {
    DEFAULT: "gemini-1.5-flash",
    PREMIUM: "gemini-1.5-pro",
  },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Rate Limiting
// ─────────────────────────────────────────────────────────────────────────────

export const RATE_LIMIT = {
  GLOBAL: { WINDOW_MS: 15 * 60 * 1000, MAX: 300 },
  AUTH: { WINDOW_MS: 15 * 60 * 1000, MAX: 10 },
  CHAT: { WINDOW_MS: 60 * 1000, MAX: 20 },
  UPLOAD: { WINDOW_MS: 60 * 60 * 1000, MAX: 50 },
  API: { WINDOW_MS: 60 * 1000, MAX: 100 },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Tickets
// ─────────────────────────────────────────────────────────────────────────────

export const TICKET = {
  AUTO_CLOSE_DAYS: 7,
  SLA_HOURS: {
    CRITICAL: 1,
    URGENT: 4,
    HIGH: 8,
    MEDIUM: 24,
    LOW: 72,
  },
  MAX_ATTACHMENTS: 10,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Redis Cache Keys (prefixed to avoid collisions)
// ─────────────────────────────────────────────────────────────────────────────

export const CACHE_KEYS = {
  userSession: (userId: string) => `session:${userId}`,
  tokenBlacklist: (jti: string) => `blacklist:${jti}`,
  rateLimitAuth: (ip: string) => `rate:auth:${ip}`,
  orgSettings: (orgId: string) => `org:settings:${orgId}`,
  aiSettings: (orgId: string) => `ai:settings:${orgId}`,
  userProfile: (userId: string) => `user:${userId}`,
  dashboardStats: (orgId: string) => `stats:${orgId}`,
} as const;

// ─────────────────────────────────────────────────────────────────────────────
// Queue Names
// ─────────────────────────────────────────────────────────────────────────────

export const QUEUES = {
  DOCUMENT_PROCESSING: "document-processing",
  EMAIL: "notifications-email",
  IN_APP_NOTIFICATION: "notifications-in-app",
  TICKET_ESCALATION: "ticket-escalation",
  AI_ANALYTICS: "ai-analytics",
} as const;
