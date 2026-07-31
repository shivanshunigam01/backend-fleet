import http from "http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { initCloudinary } from "./config/cloudinary.js";
import { initMailer } from "./config/smtp.js";
import { connectDatabase, disconnectDatabase } from "./database/connection.js";
import { connectRedis } from "./lib/redis.js";
import { initSockets } from "./sockets/index.js";
import { registerCronJobs } from "./cron/index.js";

async function bootstrap() {
  await connectDatabase();
  await connectRedis();
  initCloudinary();
  initMailer();
  registerCronJobs();

  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);

  server.listen(env.port, () => {
    logger.info(`${env.appName} v${env.appVersion} listening on ${env.apiUrl}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received — graceful shutdown`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", { error: err.message, stack: err.stack });
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", {
    reason: reason instanceof Error ? reason.message : String(reason),
  });
  process.exit(1);
});

bootstrap().catch((err) => {
  logger.error("Failed to start server", {
    error: (err as Error).message,
    stack: (err as Error).stack,
  });
  process.exit(1);
});
