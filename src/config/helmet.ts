import type { HelmetOptions } from "helmet";

/** Helmet security headers (API-friendly CSP disabled for JSON APIs) */
export const helmetOptions: HelmetOptions = {
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
};
