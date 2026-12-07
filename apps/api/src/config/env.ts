/**
 * @module config/env
 * @description Environment configuration with runtime validation.
 *
 * WHY THIS PATTERN?
 * - process.env is untyped. process.env.PORT is string|undefined.
 * - We validate ALL env vars at startup, not at runtime when they're needed.
 * - If a required variable is missing, the app REFUSES to start with a clear error.
 * - This prevents the classic bug: "app starts fine, crashes at 3am in production
 *   because EMAIL_SMTP was never set."
 *
 * HOW IT WORKS:
 * - Zod parses process.env against our schema.
 * - On failure → logs exactly which vars are missing → process.exit(1).
 * - On success → exports a fully-typed `env` object. No more string coercion.
 *
 * USAGE:
 *   import { env } from "./env.js";
 *   console.log(env.PORT); // number, not string
 */

import { config as loadDotenv } from "dotenv";
import { resolve } from "node:path";
import { z } from "zod";

// Load .env before Zod parses process.env.
// process.cwd() is the backend/ directory when running `pnpm dev` from backend/.
// The --env-file flag on tsx handles this in dev; dotenv.config() is the fallback
// for `node dist/index.js` production builds and test runners.
loadDotenv({ path: resolve(process.cwd(), ".env"), override: false });

// ─────────────────────────────────────────────────────────────────────────────
// Schema
// ─────────────────────────────────────────────────────────────────────────────

const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1024).max(65535).default(4000),
  API_VERSION: z.string().default("v1"),
  FRONTEND_URL: z.string().url(),
  BACKEND_URL: z.string().url(),
  LOG_LEVEL: z.enum(["error", "warn", "info", "http", "debug"]).default("info"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // Redis
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),

  // JWT
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_EMAIL_VERIFICATION_SECRET: z.string().min(32),
  JWT_PASSWORD_RESET_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRY: z.string().default("15m"),
  JWT_REFRESH_EXPIRY: z.string().default("7d"),
  JWT_EMAIL_VERIFICATION_EXPIRY: z.string().default("24h"),
  JWT_PASSWORD_RESET_EXPIRY: z.string().default("1h"),

  // Email
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_SECURE: z
    .string()
    .transform((v) => v === "true")
    .default("false"),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().min(1),

  // OpenAI
  OPENAI_API_KEY: z.string().default(""),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  OPENAI_MAX_TOKENS: z.coerce.number().default(2048),
  OPENAI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.1),

  // Vector DB
  VECTOR_DB_PROVIDER: z.enum(["chroma"]).default("chroma"),
  CHROMA_URL: z.string().url().optional(),
  CHROMA_AUTH_TOKEN: z.string().optional(),
  CHROMA_COLLECTION_NAME: z.string().default("ai_support_docs"),
  PINECONE_API_KEY: z.string().optional(),
  PINECONE_INDEX_NAME: z.string().optional(),
  PINECONE_ENVIRONMENT: z.string().optional(),

  // Storage
  STORAGE_PROVIDER: z.enum(["local"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("./uploads"),
  S3_BUCKET_NAME: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),

  // CORS & Security
  CORS_ORIGIN: z.string().min(1),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().default(10),

  // RAG
  RAG_CHUNK_SIZE: z.coerce.number().default(1000),
  RAG_CHUNK_OVERLAP: z.coerce.number().default(200),
  RAG_MAX_RETRIEVAL_RESULTS: z.coerce.number().default(5),
  RAG_CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.7),

  // BullMQ Queues
  QUEUE_DOCUMENT_PROCESSING: z.string().default("document-processing"),
  QUEUE_EMAIL: z.string().default("email"),
  QUEUE_NOTIFICATIONS: z.string().default("notifications"),
});

// ─────────────────────────────────────────────────────────────────────────────
// Parse & Validate
// ─────────────────────────────────────────────────────────────────────────────

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Format Zod errors into a readable message
  const errors = parsed.error.flatten().fieldErrors;
  const errorMessages = Object.entries(errors)
    .map(([field, messages]) => `  ✗ ${field}: ${messages.join(", ")}`)
    .join("\n");

  console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.error("❌  FATAL: Invalid environment configuration");
  console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.error(errorMessages);
  console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.error("Copy backend/.env.example to backend/.env and fill in the missing values.");

  process.exit(1);
}

// ─────────────────────────────────────────────────────────────────────────────
// Export
// ─────────────────────────────────────────────────────────────────────────────

export const env = parsed.data;

/** Convenience helpers */
export const isDev = env.NODE_ENV === "development";
export const isProd = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";

export type Env = z.infer<typeof envSchema>;
