import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";
import { sendFail } from "../utils/response.js";
import { logger } from "../config/logger.js";
import { env } from "../config/env.js";

/**
 * Global error handler — normalizes AppError, Mongoose, JWT, Multer, etc.
 */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  // Operational AppError hierarchy
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(err.message, { code: err.code, stack: err.stack });
    }
    sendFail(res, err.statusCode, err.message, err.code, err.errors);
    return;
  }

  if (err && typeof err === "object") {
    const e = err as {
      name?: string;
      message?: string;
      errors?: unknown;
      code?: number | string;
      keyValue?: unknown;
      statusCode?: number;
    };

    // Mongoose validation
    if (e.name === "ValidationError") {
      sendFail(res, 422, "Validation failed", "MONGO_VALIDATION_ERROR", e.errors);
      return;
    }

    // Mongoose cast
    if (e.name === "CastError") {
      sendFail(res, 400, "Invalid identifier", "INVALID_ID");
      return;
    }

    // Duplicate key
    if (e.code === 11000) {
      sendFail(res, 409, "Duplicate key", "DUPLICATE_KEY", e.keyValue);
      return;
    }

    // jsonwebtoken
    if (e.name === "JsonWebTokenError" || e.name === "TokenExpiredError") {
      sendFail(res, 401, e.message || "Invalid token", "JWT_ERROR");
      return;
    }

    // Multer
    if (e.name === "MulterError") {
      sendFail(res, 400, e.message || "Upload error", "UPLOAD_ERROR");
      return;
    }

    // CORS
    if (e.message?.startsWith("CORS blocked")) {
      sendFail(res, 403, e.message, "CORS_ERROR");
      return;
    }
  }

  logger.error("Unhandled error", {
    message: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error && env.isDev ? err.stack : undefined,
  });

  sendFail(res, 500, "Internal server error", "INTERNAL_ERROR");
}
