import { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

let redis: Redis | null = null;
let available = false;

/** Optional Redis client for cache/queues (graceful if missing) */
export async function connectRedis(): Promise<void> {
  if (!env.redisUrl) {
    logger.warn("REDIS_URL not set — cache/queues disabled");
    return;
  }
  try {
    redis = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    await redis.connect();
    available = true;
    logger.info("Redis connected");
  } catch (err) {
    available = false;
    logger.warn(`Redis unavailable: ${(err as Error).message}`);
  }
}

export function getRedis(): Redis | null {
  return available ? redis : null;
}
