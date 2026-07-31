import type { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger.js";

/**
 * Activity logger — user-facing timeline events (stub).
 * Will write to `activity_logs` when Activity module is added.
 */
export function activityLogger(entityType: string, event: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    logger.debug("ACTIVITY", {
      entityType,
      event,
      actorId: req.auth?.userId,
      entityId: req.params.id,
      requestId: req.requestId,
    });
    next();
  };
}
