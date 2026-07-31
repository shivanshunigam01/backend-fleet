import type { Request, Response, NextFunction } from "express";
import { sendFail } from "../utils/response.js";

/** 404 handler for unmatched routes */
export function notFound(_req: Request, res: Response, _next: NextFunction): void {
  sendFail(res, 404, "Route not found", "NOT_FOUND");
}
