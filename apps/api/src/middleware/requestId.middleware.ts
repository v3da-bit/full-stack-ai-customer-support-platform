/**
 * @module middleware/requestId
 * @description Attaches a unique request ID to every incoming request.
 *
 * WHY REQUEST IDs?
 * - Distributed tracing: correlate logs across services using the same ID
 * - Frontend can log the requestId for bug reports
 * - If using Sentry / Datadog, include requestId in error metadata
 *
 * The ID is:
 * 1. Taken from X-Request-ID header if provided (client-generated or from load balancer)
 * 2. Generated fresh if not provided
 */

import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const requestId = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
  req.headers["x-request-id"] = requestId;
  res.setHeader("X-Request-ID", requestId);
  next();
};
