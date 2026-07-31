import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

/** Attach X-Request-Id to every request/response */
export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers["x-request-id"] as string) || randomUUID();
  req.requestId = id;
  res.locals.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}
