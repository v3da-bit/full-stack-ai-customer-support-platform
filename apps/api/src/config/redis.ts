/**
 * @module config/redis
 * @description Redis client singleton using ioredis.
 *
 * USED FOR:
 * - Refresh token blacklisting (logout invalidation)
 * - Rate limiting store
 * - BullMQ job queue backend
 * - Response caching
 * - Session storage
 *
 * WHY IOREDIS over redis (node-redis)?
 * - Better TypeScript support
 * - Built-in reconnect logic with exponential backoff
 * - BullMQ requires ioredis
 *
 * USAGE:
 *   import { redis } from "./redis.js";
 *   await redis.set("key", "value", "EX", 3600);
 */

import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

// ─────────────────────────────────────────────────────────────────────────────
// Singleton
// ─────────────────────────────────────────────────────────────────────────────

const createRedisClient = (): Redis => {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true, // Don't connect immediately; wait for .connect()
    retryStrategy: (times: number) => {
      const maxRetryDelay = 5000; // 5 seconds max
      const delay = Math.min(times * 500, maxRetryDelay);
      logger.warn(`Redis reconnecting... attempt ${times}, delay ${delay}ms`);
      return delay;
    },
  });

  client.on("connect", () => logger.info("✅ Redis connected"));
  client.on("ready", () => logger.info("✅ Redis ready"));
  client.on("error", (err: Error) => logger.error("Redis error", { error: err.message }));
  client.on("close", () => logger.warn("Redis connection closed"));
  client.on("reconnecting", () => logger.warn("Redis reconnecting..."));

  return client;
};

export const redis = createRedisClient();

// ─────────────────────────────────────────────────────────────────────────────
// Connection
// ─────────────────────────────────────────────────────────────────────────────

export const connectRedis = async (): Promise<void> => {
  try {
    await redis.connect();
    logger.info("✅ Redis connected successfully");
  } catch (error) {
    logger.error("❌ Redis connection failed", { error });
    throw error;
  }
};

export const disconnectRedis = (): void => {
  redis.disconnect();
  logger.info("Redis disconnected");
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Prefix all keys to avoid collisions in shared Redis instances */
export const cacheKey = (...parts: string[]): string => `ai-support:${parts.join(":")}`;

/** Set a JSON value with optional TTL (seconds) */
export const setJson = async (key: string, value: unknown, ttlSeconds?: number): Promise<void> => {
  const serialized = JSON.stringify(value);
  if (ttlSeconds !== undefined) {
    await redis.set(key, serialized, "EX", ttlSeconds);
  } else {
    await redis.set(key, serialized);
  }
};

/** Get a JSON value, returning null if not found */
export const getJson = async <T>(key: string): Promise<T | null> => {
  const value = await redis.get(key);
  if (value === null) {
    return null;
  }
  return JSON.parse(value) as T;
};
