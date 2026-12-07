import { prisma } from "./config/database.js";
import { redis } from "./config/redis.js";
/**
 * @module app
 * @description Express application factory.
 *
 * WHY FACTORY PATTERN (createApp) INSTEAD OF EXPORTING APP DIRECTLY?
 * - Testability: tests call createApp() to get a fresh instance without
 *   starting the server or listening on a port.
 * - Separation of concerns: app config vs server startup.
 * - Allows multiple app instances in tests without port conflicts.
 */

import "express-async-errors"; // Patches Express to handle async errors in routes
import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";

import { env, isDev } from "./config/env.js";
import { morganStream } from "./config/logger.js";
import { API } from "@ai-support/config";

// Routes
import apiRouter from "./routes/index.js";

// Error handling
import { errorHandler } from "./middleware/error.middleware.js";
import { notFoundHandler } from "./middleware/notFound.middleware.js";
import { requestIdMiddleware } from "./middleware/requestId.middleware.js";

// ─────────────────────────────────────────────────────────────────────────────
// App Factory
// ─────────────────────────────────────────────────────────────────────────────

export const createApp = (): Express => {
  const app = express();

  // ── Trust proxy (needed for rate limiting behind Nginx/Cloudflare) ─────────
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

  // ── Security Headers (Helmet) ───────────────────────────────────────────────
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "blob:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false, // Needed for streaming responses
    }),
  );

  // ── CORS ───────────────────────────────────────────────────────────────────
  const allowedOrigins = env.CORS_ORIGIN.split(",").map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Postman)
        if (!origin) {
          callback(null, true);
          return;
        }

        // Allow configured origins or wildcard
        if (allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
          callback(null, true);
          return;
        }

        // In dev mode, allow localhost, 127.0.0.1, and local private network IPs (192.168.x.x, 10.x.x.x, 172.x.x.x)
        if (isDev) {
          const isLocalDevOrigin =
            origin.startsWith("http://localhost:") ||
            origin.startsWith("http://127.0.0.1:") ||
            /^http:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(
              origin,
            );

          if (isLocalDevOrigin) {
            callback(null, true);
            return;
          }
        }

        callback(new Error(`CORS: Origin ${origin} not allowed`));
      },
      credentials: true, // Allow cookies (refresh token in httpOnly cookie)
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
      exposedHeaders: ["X-Total-Count", "X-Request-ID"],
    }),
  );

  // ── Global Rate Limiting ────────────────────────────────────────────────────
  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX_REQUESTS,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: {
        success: false,
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests, please try again later.",
        },
      },
    }),
  );

  // ── Body Parsing ────────────────────────────────────────────────────────────
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(cookieParser());

  // ── Compression ─────────────────────────────────────────────────────────────
  app.use(
    compression({
      // Don't compress SSE streams
      filter: (req: Request, res: Response) => {
        if (req.headers.accept === "text/event-stream") {
          return false;
        }
        return compression.filter(req, res);
      },
    }),
  );

  // ── Request ID ──────────────────────────────────────────────────────────────
  // Adds a unique X-Request-ID header to every request for distributed tracing
  app.use(requestIdMiddleware);

  // ── HTTP Request Logging ────────────────────────────────────────────────────
  const morganFormat = isDev
    ? "dev"
    : ":remote-addr - :method :url :status :res[content-length] - :response-time ms";

  app.use(morgan(morganFormat, { stream: morganStream }));

  // ── Health Check ────────────────────────────────────────────────────────────
  // No auth required — used by load balancers and monitoring
  app.get("/health", async (_req: Request, res: Response) => {
    const results = await Promise.allSettled([
      prisma.$queryRaw`SELECT 1`,
      redis.ping(),
      fetch(`${env.CHROMA_URL ?? "http://localhost:8000"}/api/v2/heartbeat`, {
        signal: AbortSignal.timeout(3000),
      }).then((r) => {
        if (!r.ok) {
          throw new Error("Chroma unavailable");
        }
      }),
    ]);
    const services = Object.fromEntries(
      ["database", "redis", "chroma"].map((name, i) => [
        name,
        results[i]?.status === "fulfilled" ? "healthy" : "unavailable",
      ]),
    );
    const healthy = results.every((r) => r.status === "fulfilled");
    res.status(healthy ? 200 : 503).json({ status: healthy ? "healthy" : "degraded", services });
  });

  // ── API Routes ──────────────────────────────────────────────────────────────
  app.use(API.PREFIX, apiRouter);

  // ── 404 Handler ─────────────────────────────────────────────────────────────
  app.use(notFoundHandler);

  // ── Global Error Handler ────────────────────────────────────────────────────
  // Must be LAST middleware — 4 arguments tells Express it's an error handler
  app.use((err: Error, req: Request, res: Response, next: NextFunction): void => {
    errorHandler(err, req, res, next);
  });

  return app;
};
