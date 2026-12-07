import { Queue } from "bullmq";
import { Redis } from "ioredis";
import { QUEUES } from "@ai-support/config";
import { env } from "./env.js";
const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
const options = {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 100,
  },
};
export const documentQueue = new Queue(QUEUES.DOCUMENT_PROCESSING, options);
export const emailQueue = new Queue(QUEUES.EMAIL, options);
export const notificationQueue = new Queue(QUEUES.IN_APP_NOTIFICATION, options);
export async function closeQueues(): Promise<void> {
  await Promise.all([documentQueue.close(), emailQueue.close(), notificationQueue.close()]);
  connection.disconnect();
}
