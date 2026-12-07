import { Redis } from "ioredis";

/**
 * Create a dedicated Redis connection for BullMQ workers.
 * BullMQ requires maxRetriesPerRequest=null for blocking commands.
 */
export const createRedisConnection = (): Redis => {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL environment variable is required");
  }

  return new Redis(redisUrl, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false, // Required by BullMQ
    lazyConnect: false,
    retryStrategy: (times: number) => Math.min(times * 500, 5000),
  });
};
