/**
 * @module config/logger
 * @description Structured logging using Winston.
 *
 * WHY WINSTON OVER console.log?
 * - Structured JSON logs in production (parseable by Datadog, Loki, CloudWatch)
 * - Log levels: only show debug in dev, errors/warns in prod
 * - Request correlation: every log includes requestId for tracing
 * - colorized output in dev for readability
 *
 * USAGE:
 *   import { logger } from "./logger.js";
 *   logger.info("Server started", { port: 4000 });
 *   logger.error("Database connection failed", { error: err.message });
 */

import winston from "winston";
import { env, isDev } from "./env.js";

// ─────────────────────────────────────────────────────────────────────────────
// Custom Formats
// ─────────────────────────────────────────────────────────────────────────────

const developmentFormat = winston.format.combine(
  winston.format.timestamp({ format: "HH:mm:ss" }),
  winston.format.colorize({ all: true }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length > 0 ? `\n${JSON.stringify(meta, null, 2)}` : "";
    return `[${String(timestamp)}] ${level}: ${String(message)}${metaStr}`;
  }),
);

const productionFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

// ─────────────────────────────────────────────────────────────────────────────
// Logger Instance
// ─────────────────────────────────────────────────────────────────────────────

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  format: isDev ? developmentFormat : productionFormat,
  defaultMeta: {
    service: "ai-support-backend",
    environment: env.NODE_ENV,
  },
  transports: [
    new winston.transports.Console({
      silent: env.NODE_ENV === "test",
    }),
  ],
  // Do NOT exit on handled exceptions
  exitOnError: false,
});

// ─────────────────────────────────────────────────────────────────────────────
// Request Logger (for Morgan integration)
// ─────────────────────────────────────────────────────────────────────────────

/** Creates a Morgan-compatible write stream that routes to Winston */
export const morganStream = {
  write: (message: string): void => {
    logger.http(message.trim());
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Child Logger Factory
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Creates a child logger with pre-bound metadata.
 * Use this in services/repositories to automatically include context.
 *
 * @example
 * const log = createChildLogger("AuthService");
 * log.info("User logged in", { userId: "123" });
 * // → { service: "ai-support-backend", module: "AuthService", message: "User logged in", userId: "123" }
 */
export const createChildLogger = (module: string): winston.Logger => logger.child({ module });
