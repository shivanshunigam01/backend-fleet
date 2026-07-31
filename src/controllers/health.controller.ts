import type { Request, Response } from "express";
import { getHealthSnapshot } from "../services/health.service.js";
import { sendSuccess } from "../utils/response.js";

/** GET /health — liveness + dependency status */
export async function getHealth(_req: Request, res: Response) {
  const snapshot = getHealthSnapshot();
  const statusCode = snapshot.database.connected ? 200 : 503;
  return sendSuccess(
    res,
    snapshot,
    snapshot.database.connected ? "Healthy" : "Degraded",
    statusCode,
  );
}
