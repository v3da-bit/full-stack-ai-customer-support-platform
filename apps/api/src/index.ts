import { closeQueues } from "./config/queues.js";
/**
 * @module index
 * @description Application entry point — server startup with graceful shutdown.
 *
 * STARTUP SEQUENCE:
 * 1. Validate environment variables (env.ts — fails fast if misconfigured)
 * 2. Connect to PostgreSQL
 * 3. Connect to Redis
 * 4. Create Express app
 * 5. Attach Socket.IO
 * 6. Start listening
 * 7. Register graceful shutdown handlers
 *
 * GRACEFUL SHUTDOWN:
 * When the process receives SIGTERM (Docker stop, Kubernetes pod termination)
 * or SIGINT (Ctrl+C):
 * 1. Stop accepting new requests
 * 2. Wait for in-flight requests to complete (30s timeout)
 * 3. Close DB connection pools
 * 4. Exit cleanly
 *
 * This prevents:
 * - Dropped requests during deployments
 * - Corrupted DB transactions
 * - Lost job queue items
 */

// MUST be the first import to load and validate env vars
import "./config/env.js";

import { createServer } from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { connectRedis, disconnectRedis } from "./config/redis.js";
import { logger } from "./config/logger.js";
import { env } from "./config/env.js";

// ─────────────────────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────────────────────

const bootstrap = async (): Promise<void> => {
  logger.info("🚀 Starting AI Customer Support Platform...");
  logger.info(`   Environment: ${env.NODE_ENV}`);
  logger.info(`   Port: ${env.PORT}`);

  // 1. Connect to dependencies
  await connectDatabase();
  await connectRedis();

  // 2. Create Express app
  const app = createApp();
  const httpServer = createServer(app);

  // 4. Start listening
  httpServer.listen(env.PORT, () => {
    logger.info(`✅ Server running at http://localhost:${env.PORT}`);
    logger.info(`✅ Health check: http://localhost:${env.PORT}/health`);
    logger.info(`✅ API: http://localhost:${env.PORT}/api/${env.API_VERSION}`);
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Graceful Shutdown
  // ─────────────────────────────────────────────────────────────────────────

  const shutdown = async (signal: string): Promise<void> => {
    logger.warn(`${signal} received. Initiating graceful shutdown...`);

    // Stop accepting new connections
    const serverClosed = new Promise<void>((resolve) =>
      httpServer.close(() => {
        resolve();
      }),
    );

    // Give in-flight requests 30 seconds to complete
    const SHUTDOWN_TIMEOUT = 30_000;
    const forceShutdownTimer = setTimeout(() => {
      logger.error("Graceful shutdown timed out. Forcing exit.");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT);

    try {
      // Close infrastructure connections
      await serverClosed;
      await closeQueues();
      await disconnectDatabase();
      disconnectRedis();

      clearTimeout(forceShutdownTimer);
      logger.info("✅ Graceful shutdown complete");
      process.exit(0);
    } catch (error) {
      logger.error("Error during shutdown", { error });
      clearTimeout(forceShutdownTimer);
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  // ─────────────────────────────────────────────────────────────────────────
  // Unhandled Rejection Guard
  // ─────────────────────────────────────────────────────────────────────────

  process.on("unhandledRejection", (reason: unknown) => {
    logger.error("Unhandled Promise Rejection", { reason });
    // In production, shut down so the orchestrator restarts the process
    if (env.NODE_ENV === "production") {
      void shutdown("unhandledRejection");
    }
  });

  process.on("uncaughtException", (error: Error) => {
    logger.error("Uncaught Exception — shutting down", {
      error: error.message,
      stack: error.stack,
    });
    void shutdown("uncaughtException");
  });
};

// ─────────────────────────────────────────────────────────────────────────────
// Run
// ─────────────────────────────────────────────────────────────────────────────

bootstrap().catch((error: unknown) => {
  logger.error("Failed to start application", { error });
  process.exit(1);
});
