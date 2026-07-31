import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const MAX_RETRIES = 5;
const RETRY_MS = 3000;

export type DbStatus = {
  connected: boolean;
  readyState: number;
  host?: string;
  name?: string;
};

/**
 * Connect to MongoDB with retry + pool settings suitable for multi-tenant ERP scale.
 */
export async function connectDatabase(): Promise<typeof mongoose> {
  mongoose.set("strictQuery", true);

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      attempt += 1;
      const conn = await mongoose.connect(env.mongoUri, {
        maxPoolSize: 50,
        minPoolSize: 5,
        serverSelectionTimeoutMS: 10_000,
      });
      logger.info(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } catch (err) {
      logger.error(`MongoDB connection attempt ${attempt} failed`, {
        error: (err as Error).message,
      });
      if (attempt >= MAX_RETRIES) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, RETRY_MS));
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  logger.info("MongoDB disconnected");
}

export function getDbStatus(): DbStatus {
  const { connection } = mongoose;
  return {
    connected: connection.readyState === 1,
    readyState: connection.readyState,
    host: connection.host,
    name: connection.name,
  };
}
