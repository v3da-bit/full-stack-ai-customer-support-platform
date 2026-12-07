import { checkOverdueTickets } from "./processors/sla.processor.js";
import { prisma } from "./config/database.js";
/**
 * @module worker/index
 * @description Worker process entry point.
 *
 * WHY A SEPARATE WORKER PROCESS?
 *
 * The API server handles HTTP requests. Document processing (parsing, chunking,
 * generating embeddings) can take 30–120 seconds for large PDFs. If done
 * synchronously in the API, it would:
 *   1. Block the request for 2 minutes (terrible UX)
 *   2. Risk timeout from load balancers (usually 30s)
 *   3. Crash the API if the AI provider call fails
 *
 * Instead:
 *   API: Upload file → validate → save metadata → enqueue job → return 202 Accepted
 *   Worker: Dequeue job → process document → update status → notify via WebSocket
 *
 * This also means workers can be scaled independently from the API.
 * Need more document processing capacity? Scale workers, not API servers.
 *
 * BULLMQ ARCHITECTURE:
 *   - Queue: defined in API and Worker (shared name via QUEUES constant)
 *   - Producer: API server adds jobs to the queue
 *   - Consumer (Worker): this process pulls and processes jobs
 *   - Redis: the transport/storage layer
 *
 * GRACEFUL SHUTDOWN:
 * BullMQ workers must complete in-flight jobs before shutting down.
 * We use worker.close() which waits for active jobs to finish.
 */

// Load env first
import { config as loadDotenv } from "dotenv";
import { resolve } from "node:path";
loadDotenv({ path: resolve(process.cwd(), ".env"), override: false });

import { Worker, Queue, type Job } from "bullmq";
import { QUEUES } from "@ai-support/config";
import type { DocumentProcessingJob, EmailJob, NotificationJob } from "@ai-support/types";
import { createRedisConnection } from "./config/redis.js";
import { logger } from "./config/logger.js";
import { processDocument } from "./processors/document.processor.js";
import { sendEmail } from "./processors/email.processor.js";
import { sendNotification } from "./processors/notification.processor.js";

// ─────────────────────────────────────────────────────────────────────────────
// Bootstrap
// ─────────────────────────────────────────────────────────────────────────────

const bootstrap = async (): Promise<void> => {
  logger.info("🔧 Starting AI Support Platform Worker...");

  const connection = createRedisConnection();

  // ── Document Processing Worker ─────────────────────────────────────────────
  const documentWorker = new Worker<DocumentProcessingJob>(
    QUEUES.DOCUMENT_PROCESSING,
    async (job: Job<DocumentProcessingJob>) => {
      logger.info("Processing document job", {
        jobId: job.id,
        documentId: job.data.documentId,
      });
      return processDocument(job.data);
    },
    {
      connection,
      concurrency: 3, // Process 3 documents in parallel
      limiter: { max: 10, duration: 60_000 }, // Max 10 jobs/minute (API rate limits)
    },
  );

  // ── Email Worker ───────────────────────────────────────────────────────────
  const emailWorker = new Worker<EmailJob>(
    QUEUES.EMAIL,
    async (job: Job<EmailJob>) => {
      logger.info("Sending email", { jobId: job.id, to: job.data.to, template: job.data.template });
      return sendEmail(job.data);
    },
    {
      connection,
      concurrency: 10,
    },
  );

  // ── Notification Worker ────────────────────────────────────────────────────
  const notificationWorker = new Worker<NotificationJob>(
    QUEUES.IN_APP_NOTIFICATION,
    async (job: Job<NotificationJob>) => {
      logger.info("Sending notification", { jobId: job.id, userId: job.data.userId });
      return sendNotification(job.data, job.id);
    },
    {
      connection,
      concurrency: 20,
    },
  );

  // ── Event Handlers ─────────────────────────────────────────────────────────
  const slaQueue = new Queue(QUEUES.TICKET_ESCALATION, { connection });
  await slaQueue.upsertJobScheduler(
    "sla-check",
    { every: 60_000 },
    { name: "sla-check", data: {}, opts: { removeOnComplete: 10, removeOnFail: 10 } },
  );
  const slaWorker = new Worker(QUEUES.TICKET_ESCALATION, checkOverdueTickets, {
    connection,
    concurrency: 1,
  });
  const workers = [documentWorker, emailWorker, notificationWorker, slaWorker];

  workers.forEach((worker) => {
    worker.on("completed", (job) => {
      logger.info(`Job ${job.id ?? "?"} completed`, { queue: worker.name });
    });

    worker.on("failed", (job, err) => {
      logger.error(`Job ${job?.id ?? "?"} failed`, {
        queue: worker.name,
        error: err.message,
        attempts: job?.attemptsMade,
      });
    });

    worker.on("error", (err) => {
      logger.error("Worker error", { queue: worker.name, error: err.message });
    });
  });

  logger.info("✅ Workers started", {
    workers: [QUEUES.DOCUMENT_PROCESSING, QUEUES.EMAIL, QUEUES.IN_APP_NOTIFICATION],
  });

  // ── Graceful Shutdown ──────────────────────────────────────────────────────
  const shutdown = async (signal: string): Promise<void> => {
    logger.warn(`${signal} received. Closing workers gracefully...`);

    // close() waits for active jobs to complete before shutting down
    await Promise.all(workers.map((w) => w.close()));
    await slaQueue.close();
    connection.disconnect();
    await prisma.$disconnect();

    logger.info("✅ Worker shutdown complete");
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  process.on("unhandledRejection", (reason: unknown) => {
    logger.error("Unhandled Promise Rejection in worker", { reason });
  });
};

void bootstrap().catch((error: unknown) => {
  logger.error("Worker startup failed", { error });
  process.exit(1);
});
