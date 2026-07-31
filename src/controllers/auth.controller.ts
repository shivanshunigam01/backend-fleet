import type { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import { sendSuccess } from "../utils/response.js";
import { UnauthorizedError } from "../utils/AppError.js";
import { env } from "../config/env.js";

function setAuthCookies(res: Response, accessToken: string, refreshToken: string, remember?: boolean) {
  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    maxAge: 15 * 60 * 1000,
    path: "/",
  });
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: env.cookie.secure,
    sameSite: env.cookie.sameSite,
    maxAge: remember ? 30 * 86400000 : 7 * 86400000,
    path: "/api/v1/auth",
  });
}

export async function login(req: Request, res: Response) {
  const result = await authService.login({
    ...req.body,
    ip: req.ip,
    userAgent: req.headers["user-agent"],
    requestId: req.requestId,
  });
  setAuthCookies(res, result.accessToken, result.refreshToken, req.body.remember);
  return sendSuccess(res, result, "Logged in");
}

export async function refresh(req: Request, res: Response) {
  const raw = (req.body.refreshToken as string) || (req.cookies?.refreshToken as string);
  if (!raw) throw new UnauthorizedError("Refresh token required");
  const result = await authService.refresh(raw, { ip: req.ip, userAgent: req.headers["user-agent"] });
  setAuthCookies(res, result.accessToken, result.refreshToken);
  return sendSuccess(res, result, "Token refreshed");
}

export async function logout(req: Request, res: Response) {
  const raw = (req.body.refreshToken as string) || (req.cookies?.refreshToken as string);
  await authService.logout(raw, {
    actorId: req.auth?.userId,
    requestId: req.requestId,
    ip: req.ip,
  });
  res.clearCookie("refreshToken", { path: "/api/v1/auth" });
  res.clearCookie("accessToken", { path: "/" });
  return sendSuccess(res, null, "Logged out");
}

export async function me(req: Request, res: Response) {
  return sendSuccess(res, await authService.me(req.auth!.userId));
}

export async function forgotPassword(req: Request, res: Response) {
  await authService.forgotPassword(req.body.email, req.ip);
  return sendSuccess(res, { sent: true }, "If the email exists, a reset link was sent");
}

export async function resetPassword(req: Request, res: Response) {
  return sendSuccess(res, await authService.resetPassword(req.body.token, req.body.password), "Password reset");
}

export async function changePassword(req: Request, res: Response) {
  return sendSuccess(
    res,
    await authService.changePassword(req.auth!.userId, req.body.currentPassword, req.body.newPassword),
    "Password changed",
  );
}

export async function sendVerification(req: Request, res: Response) {
  return sendSuccess(res, await authService.sendEmailVerification(req.auth!.userId));
}

export async function verifyEmail(req: Request, res: Response) {
  return sendSuccess(res, await authService.verifyEmail(req.body.token || req.params.token));
}

export async function sendOtp(req: Request, res: Response) {
  return sendSuccess(res, await authService.sendOtp({ ...req.body, userId: req.auth?.userId }));
}

export async function verifyOtp(req: Request, res: Response) {
  return sendSuccess(res, await authService.verifyOtp(req.body));
}

export async function listSessions(req: Request, res: Response) {
  return sendSuccess(res, await authService.listSessions(req.auth!.userId));
}

export async function revokeSession(req: Request, res: Response) {
  return sendSuccess(res, await authService.revokeSession(req.auth!.userId, String(req.params.id)));
}

export async function revokeAllSessions(req: Request, res: Response) {
  return sendSuccess(res, await authService.revokeAllSessions(req.auth!.userId));
}
