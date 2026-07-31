import os from "os";
import { env } from "../config/env.js";
import { getDbStatus } from "../database/connection.js";
import { isCloudinaryReady } from "../config/cloudinary.js";
import { getMailer } from "../config/smtp.js";
import { aisensyConfig } from "../config/aisensy.js";

/** Aggregate runtime health for ops / load balancers */
export function getHealthSnapshot() {
  const mem = process.memoryUsage();
  return {
    server: {
      status: "up" as const,
      name: env.appName,
      version: env.appVersion,
      env: env.nodeEnv,
      uptimeSeconds: Math.round(process.uptime()),
      hostname: os.hostname(),
    },
    database: getDbStatus(),
    integrations: {
      cloudinary: isCloudinaryReady(),
      smtp: Boolean(getMailer()),
      aisensy: aisensyConfig.enabled,
      redis: Boolean(env.redisUrl),
    },
    memory: {
      rss: mem.rss,
      heapTotal: mem.heapTotal,
      heapUsed: mem.heapUsed,
      external: mem.external,
      unit: "bytes",
    },
    version: env.appVersion,
    timestamp: new Date().toISOString(),
  };
}
