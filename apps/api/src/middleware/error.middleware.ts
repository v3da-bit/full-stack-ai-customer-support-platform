/**
 * @module middleware/error
 * @description Global error handler for all Express routes.
 *
 * WHY CENTRALIZED ERROR HANDLING?
 * - Every route can just `throw new AppError(...)` instead of res.status(500).json(...)
 * - Consistent error shape across ALL endpoints
 * - Dev: includes stack traces. Prod: hides implementation details.
 * - Maps specific error types (Prisma, Zod, JWT) to proper HTTP status codes.
 *
 * ERROR HIERARCHY:
 *   Error
 *   └── AppError (our base — has statusCode + errorCode)
 *       ├── ValidationError (400)
 *       ├── AuthenticationError (401)
 *       ├── AuthorizationError (403)
 *       ├── NotFoundError (404)
 *       └── ConflictError (409)
 */

import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { isDev } from "../config/env.js";
import { AppError } from "../utils/errors.js";

// ─────────────────────────────────────────────────────────────────────────────
// Prisma error codes → HTTP status
// ─────────────────────────────────────────────────────────────────────────────

const PRISMA_ERROR_MAP: Record<string, { status: number; message: string }> = {
  P2002: { status: 409, message: "A record with this value already exists" },
  P2025: { status: 404, message: "Record not found" },
  P2003: { status: 400, message: "Related record not found" },
  P2014: { status: 400, message: "Invalid relation" },
};

// ─────────────────────────────────────────────────────────────────────────────
// Error Handler Middleware
// ─────────────────────────────────────────────────────────────────────────────

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,

  _next: NextFunction,
): void => {
  const requestId = req.headers["x-request-id"] as string | undefined;

  if (err.name === "MulterError") {
    res
      .status(400)
      .json({ success: false, error: { code: "UPLOAD_INVALID", message: err.message } });
    return;
  }
  // ── Our custom AppError ────────────────────────────────────────────────────
  if (err instanceof AppError) {
    logger.warn("AppError", {
      code: err.errorCode,
      status: err.statusCode,
      message: err.message,
      requestId,
      path: req.path,
    });

    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.errorCode,
        message: err.message,
        ...(isDev && { stack: err.stack }),
      },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // ── Zod Validation Error ───────────────────────────────────────────────────
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: err.flatten().fieldErrors,
      },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // ── Prisma Known Errors ────────────────────────────────────────────────────
  const prismaError = err as { code?: string; meta?: unknown };
  if (prismaError.code?.startsWith("P")) {
    const mapped = PRISMA_ERROR_MAP[prismaError.code];
    if (mapped) {
      res.status(mapped.status).json({
        success: false,
        error: {
          code: `DB_${prismaError.code}`,
          message: mapped.message,
        },
        timestamp: new Date().toISOString(),
      });
      return;
    }
  }

  // ── JWT Errors ─────────────────────────────────────────────────────────────
  if (err.name === "JsonWebTokenError") {
    res.status(401).json({
      success: false,
      error: { code: "INVALID_TOKEN", message: "Invalid authentication token" },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  if (err.name === "TokenExpiredError") {
    res.status(401).json({
      success: false,
      error: { code: "TOKEN_EXPIRED", message: "Authentication token expired" },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // ── CORS Errors ────────────────────────────────────────────────────────────
  if (err.message.startsWith("CORS:")) {
    res.status(403).json({
      success: false,
      error: { code: "CORS_BLOCKED", message: err.message },
      timestamp: new Date().toISOString(),
    });
    return;
  }

  // ── Unknown / Unhandled Error ──────────────────────────────────────────────
  logger.error("Unhandled error", {
    error: err.message,
    stack: err.stack,
    requestId,
    path: req.path,
    method: req.method,
  });

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: isDev ? err.message : "An unexpected error occurred. Please try again later.",
      ...(isDev && { stack: err.stack }),
    },
    timestamp: new Date().toISOString(),
  });
};
