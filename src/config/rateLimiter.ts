import type { Options } from "express-rate-limit";
import { env } from "./env.js";

/** Global HTTP rate limiter options */
export const rateLimitOptions: Partial<Options> = {
  windowMs: env.rateLimit.windowMs,
  max: env.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests, please try again later",
    data: null,
    errors: null,
    meta: { code: "RATE_LIMIT" },
  },
};
