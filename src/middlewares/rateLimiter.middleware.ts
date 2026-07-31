import rateLimit from "express-rate-limit";
import { rateLimitOptions } from "../config/rateLimiter.js";
import { env } from "../config/env.js";

/** Global API rate limiter */
export const rateLimiter = rateLimit(rateLimitOptions);

/** Stricter limiter for future auth endpoints */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isProd ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many auth attempts",
    data: null,
    errors: null,
    meta: { code: "AUTH_RATE_LIMIT" },
  },
});
