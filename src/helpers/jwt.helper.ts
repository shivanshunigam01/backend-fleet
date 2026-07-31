import jwt from "jsonwebtoken";
import { jwtConfig, refreshTokenConfig } from "../config/authTokens.js";
import { JwtError } from "../utils/AppError.js";

export type TokenPayload = Record<string, unknown> & { sub: string };

export function signAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, jwtConfig.secret, {
    expiresIn: jwtConfig.expiresIn,
  } as jwt.SignOptions);
}

export function signRefreshToken(payload: TokenPayload): string {
  return jwt.sign(payload, refreshTokenConfig.secret, {
    expiresIn: refreshTokenConfig.expiresIn,
  } as jwt.SignOptions);
}

export function verifyAccessToken<T extends TokenPayload = TokenPayload>(token: string): T {
  try {
    return jwt.verify(token, jwtConfig.secret) as T;
  } catch {
    throw new JwtError("Invalid or expired access token");
  }
}

export function verifyRefreshToken<T extends TokenPayload = TokenPayload>(token: string): T {
  try {
    return jwt.verify(token, refreshTokenConfig.secret) as T;
  } catch {
    throw new JwtError("Invalid or expired refresh token");
  }
}
