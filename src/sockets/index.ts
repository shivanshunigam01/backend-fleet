import type { Server as HttpServer } from "http";
import { Server } from "socket.io";
import { socketConfig } from "../config/socket.js";
import { logger } from "../config/logger.js";

let io: Server | null = null;

/**
 * Socket.io structure only — event namespaces will be registered with modules.
 * Call `initSockets(httpServer)` from `server.ts`.
 */
export function initSockets(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: socketConfig.cors,
    path: socketConfig.path,
  });

  io.on("connection", (socket) => {
    logger.debug(`Socket connected: ${socket.id}`);
    socket.on("disconnect", () => {
      logger.debug(`Socket disconnected: ${socket.id}`);
    });
  });

  // Future: io.of('/fleet'), io.of('/notifications'), etc.
  logger.info("Socket.io initialized (structure ready)");
  return io;
}

export function getIO(): Server | null {
  return io;
}
