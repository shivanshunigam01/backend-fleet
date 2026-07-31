import { env } from "./env.js";

/** Access JWT settings (used by future auth module) */
export const jwtConfig = {
  secret: env.jwt.secret,
  expiresIn: env.jwt.expiresIn,
} as const;

/** Refresh token settings (used by future auth module) */
export const refreshTokenConfig = {
  secret: env.refresh.secret,
  expiresIn: env.refresh.expiresIn,
} as const;

/** Cookie defaults for auth/session cookies */
export const cookieConfig = {
  secret: env.cookie.secret,
  secure: env.cookie.secure,
  sameSite: env.cookie.sameSite,
  httpOnly: true,
  path: "/",
} as const;
