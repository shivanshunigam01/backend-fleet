import type { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger.js";

/**
 * Audit logger middleware — records mutating successes.
 * Persist to `audit_logs` collection when Audit module is implemented.
 */
export function auditLogger(moduleName: string, action: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const originalJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode < 400) {
        logger.info("AUDIT", {
          module: moduleName,
          action,
          actorId: req.auth?.userId,
          companyId: req.auth?.companyId,
          entityId: req.params.id,
          requestId: req.requestId,
          ip: req.ip,
          method: req.method,
          path: req.originalUrl,
        });
      }
      return originalJson(body);
    };
    next();
  };
}
