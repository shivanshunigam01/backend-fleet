import type { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger.js";

/** Lightweight structured request logger (in addition to Morgan) */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on("finish", () => {
    logger.info("HTTP", {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Date.now() - start,
      ip: req.ip,
    });
  });
  next();
}
