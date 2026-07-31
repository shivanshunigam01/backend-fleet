import type { CorsOptions } from "cors";
import { env } from "./env.js";

const LOCAL_ORIGIN =
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
const PRIVATE_LAN_ORIGIN =
  /^https?:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/i;

/** Always-allowed production / staging frontends */
const STATIC_ALLOWED_ORIGINS = [
  "https://fleet.zentroverse.com",
  "http://fleet.zentroverse.com",
];

function extraOriginsFromEnv(): string[] {
  const raw = process.env.CORS_ALLOWED_ORIGINS || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true; // non-browser clients
  const configured = [
    env.frontendUrl,
    env.socketCorsOrigin,
    ...STATIC_ALLOWED_ORIGINS,
    ...extraOriginsFromEnv(),
  ].filter(Boolean);
  if (configured.includes(origin)) return true;
  // Vite may run on 8080 / 5173 / LAN IP — allow local origins in development
  if (env.isDev && (LOCAL_ORIGIN.test(origin) || PRIVATE_LAN_ORIGIN.test(origin))) {
    return true;
  }
  return false;
}

/** CORS options — allow frontend origin with credentials */
export const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-Company-Id"],
  exposedHeaders: ["X-Request-Id"],
};
