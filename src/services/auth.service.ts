import { Types } from "mongoose";
import { env } from "../config/env.js";
import { cookieConfig } from "../config/authTokens.js";
import { User } from "../models/user.model.js";
import { Organization } from "../models/organization.model.js";
import { RefreshToken } from "../models/refreshToken.model.js";
import { Session } from "../models/session.model.js";
import { Otp } from "../models/otp.model.js";
import { EmailVerification } from "../models/emailVerification.model.js";
import { PasswordReset } from "../models/passwordReset.model.js";
import { hashPassword, comparePassword } from "../helpers/password.helper.js";
import { signAccessToken, signRefreshToken } from "../helpers/jwt.helper.js";
import { generateOtp, hashOtp } from "../helpers/otp.helper.js";
import { randomToken, hashToken } from "../helpers/id.helper.js";
import { sendEmail } from "../helpers/email.helper.js";
import { resolveUserPermissions } from "./permission.service.js";
import { writeAudit } from "./audit.service.js";
import {
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ValidationAppError,
  ConflictError,
} from "../utils/AppError.js";
import {
  welcomeEmail,
  passwordResetEmail,
  otpEmail,
  verificationEmail,
} from "../emails/auth.templates.js";
import { sendOTP as waSendOtp } from "../whatsapp/index.js";

function parseTtlMs(ttl: string): number {
  const m = ttl.match(/^(\d+)([smhd])$/);
  if (!m) return 7 * 86400000;
  const n = Number(m[1]);
  const u = m[2];
  return n * (u === "s" ? 1000 : u === "m" ? 60000 : u === "h" ? 3600000 : 86400000);
}

function frontendUrl(path: string) {
  return `${env.frontendUrl.replace(/\/$/, "")}${path}`;
}

async function issueTokens(
  user: {
    _id: Types.ObjectId;
    organizationId?: Types.ObjectId | null;
    branchIds: Types.ObjectId[];
    isSuperAdmin: boolean;
    permissionsVersion: number;
    roleIds: Types.ObjectId[];
    extraPermissions?: string[];
  },
  meta: { ip?: string; userAgent?: string; deviceId?: string; deviceName?: string; remember?: boolean },
) {
  const { roles, permissions } = await resolveUserPermissions(user);
  const payload = {
    sub: user._id.toString(),
    companyId: user.organizationId?.toString() ?? null,
    organizationId: user.organizationId?.toString() ?? null,
    roles,
    permissions,
    branchIds: user.branchIds.map(String),
    permissionsVersion: user.permissionsVersion,
    isSuperAdmin: user.isSuperAdmin,
  };

  const accessToken = signAccessToken(payload);
  const rawRefresh = randomToken(48);
  const family = randomToken(16);
  const refreshTtl = meta.remember ? "30d" : env.refresh.expiresIn;

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(rawRefresh),
    family,
    deviceId: meta.deviceId || "",
    deviceName: meta.deviceName || "",
    userAgent: meta.userAgent || "",
    ip: meta.ip || "",
    expiresAt: new Date(Date.now() + parseTtlMs(refreshTtl)),
  });

  await Session.create({
    userId: user._id,
    organizationId: user.organizationId || undefined,
    refreshFamily: family,
    deviceId: meta.deviceId || "",
    deviceName: meta.deviceName || "",
    userAgent: meta.userAgent || "",
    ip: meta.ip || "",
    lastActiveAt: new Date(),
  });

  // Also sign refresh JWT for clients that prefer JWT refresh (hash stored for rotation)
  const refreshToken = signRefreshToken({
    sub: user._id.toString(),
    family,
    jti: hashToken(rawRefresh).slice(0, 16),
  });

  return {
    accessToken,
    refreshToken: rawRefresh,
    refreshJwt: refreshToken,
    cookieOptions: {
      httpOnly: cookieConfig.httpOnly,
      secure: cookieConfig.secure,
      sameSite: cookieConfig.sameSite,
      maxAge: parseTtlMs(refreshTtl),
      path: "/api/v1/auth",
    },
    user: {
      id: user._id,
      email: (await User.findById(user._id).select("email name avatarUrl status organizationId"))?.email,
      name: (await User.findById(user._id))?.name,
      organizationId: user.organizationId,
      roles,
      permissions,
      branchIds: user.branchIds,
      isSuperAdmin: user.isSuperAdmin,
      emailVerified: (await User.findById(user._id))?.emailVerified,
    },
  };
}

export async function login(input: {
  email: string;
  password: string;
  remember?: boolean;
  deviceId?: string;
  deviceName?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
}) {
  const user = await User.findOne({ email: input.email.toLowerCase(), deletedAt: null }).select(
    "+passwordHash",
  );
  if (!user) throw new UnauthorizedError("Invalid email or password");

  const ok = await comparePassword(input.password, user.passwordHash);
  if (!ok) {
    await writeAudit({
      organizationId: user.organizationId,
      actorId: user._id,
      module: "auth",
      entityType: "user",
      entityId: user._id.toString(),
      action: "login_failed",
      ip: input.ip,
      userAgent: input.userAgent,
      requestId: input.requestId,
    });
    throw new UnauthorizedError("Invalid email or password");
  }

  if (user.status === "suspended" || user.status === "inactive") {
    throw new ForbiddenError("Account is not active");
  }

  if (user.organizationId) {
    const org = await Organization.findById(user.organizationId);
    if (!org || org.status !== "active" || org.deletedAt) {
      throw new ForbiddenError("Organization is not active");
    }
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueTokens(user, input);

  await writeAudit({
    organizationId: user.organizationId,
    actorId: user._id,
    module: "auth",
    entityType: "user",
    entityId: user._id.toString(),
    action: "login",
    ip: input.ip,
    userAgent: input.userAgent,
    requestId: input.requestId,
  });

  return tokens;
}

export async function refresh(rawToken: string, meta: { ip?: string; userAgent?: string }) {
  const tokenHash = hashToken(rawToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing || existing.revokedAt || existing.expiresAt < new Date()) {
    if (existing?.family) {
      await RefreshToken.updateMany({ family: existing.family, revokedAt: null }, { revokedAt: new Date() });
      await Session.updateMany({ refreshFamily: existing.family, revokedAt: null }, { revokedAt: new Date() });
    }
    throw new UnauthorizedError("Invalid refresh token");
  }

  existing.revokedAt = new Date();
  const newRaw = randomToken(48);
  existing.replacedByHash = hashToken(newRaw);
  await existing.save();

  const user = await User.findById(existing.userId);
  if (!user || user.deletedAt || user.status !== "active") {
    throw new UnauthorizedError("User inactive");
  }

  await RefreshToken.create({
    userId: user._id,
    tokenHash: hashToken(newRaw),
    family: existing.family,
    deviceId: existing.deviceId,
    deviceName: existing.deviceName,
    userAgent: meta.userAgent || existing.userAgent,
    ip: meta.ip || existing.ip,
    expiresAt: existing.expiresAt,
  });

  await Session.updateOne(
    { refreshFamily: existing.family, revokedAt: null },
    { lastActiveAt: new Date() },
  );

  const { roles, permissions } = await resolveUserPermissions(user);
  const accessToken = signAccessToken({
    sub: user._id.toString(),
    companyId: user.organizationId?.toString() ?? null,
    organizationId: user.organizationId?.toString() ?? null,
    roles,
    permissions,
    branchIds: user.branchIds.map(String),
    permissionsVersion: user.permissionsVersion,
    isSuperAdmin: user.isSuperAdmin,
  });

  return { accessToken, refreshToken: newRaw };
}

export async function logout(rawToken?: string, meta?: { actorId?: string; requestId?: string; ip?: string }) {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (existing) {
    await RefreshToken.updateMany({ family: existing.family, revokedAt: null }, { revokedAt: new Date() });
    await Session.updateMany({ refreshFamily: existing.family, revokedAt: null }, { revokedAt: new Date() });
    await writeAudit({
      actorId: meta?.actorId || existing.userId,
      module: "auth",
      entityType: "session",
      entityId: existing.family,
      action: "logout",
      ip: meta?.ip,
      requestId: meta?.requestId,
    });
  }
}

export async function me(userId: string) {
  const user = await User.findById(userId)
    .populate("roleIds", "name slug permissions")
    .populate("branchIds", "name code")
    .populate("organizationId", "name code logoUrl currency timezone")
    .lean();
  if (!user || user.deletedAt) throw new NotFoundError("User not found");
  const { roles, permissions } = await resolveUserPermissions({
    _id: user._id,
    isSuperAdmin: user.isSuperAdmin,
    roleIds: user.roleIds as unknown as Types.ObjectId[],
    extraPermissions: user.extraPermissions,
  });
  return {
    id: user._id,
    email: user.email,
    name: user.name,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    department: user.department,
    designation: user.designation,
    organization: user.organizationId,
    branches: user.branchIds,
    roles,
    permissions,
    isSuperAdmin: user.isSuperAdmin,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    notificationPreferences: user.notificationPreferences,
    status: user.status,
  };
}

export async function forgotPassword(email: string, ip?: string) {
  const user = await User.findOne({ email: email.toLowerCase(), deletedAt: null });
  if (!user) return { sent: true };

  const raw = randomToken(32);
  await PasswordReset.create({
    userId: user._id,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    ip: ip || "",
  });

  const resetUrl = frontendUrl(`/reset-password/${raw}`);
  const tpl = passwordResetEmail(user.name, resetUrl);
  await sendEmail({ to: user.email, subject: tpl.subject, html: tpl.html });
  return { sent: true };
}

export async function resetPassword(token: string, password: string) {
  const record = await PasswordReset.findOne({
    tokenHash: hashToken(token),
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new ValidationAppError("Invalid or expired reset token");

  const user = await User.findById(record.userId).select("+passwordHash");
  if (!user) throw new NotFoundError("User not found");

  user.passwordHash = await hashPassword(password);
  user.permissionsVersion += 1;
  await user.save();
  record.usedAt = new Date();
  await record.save();

  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
  await Session.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });

  await writeAudit({
    organizationId: user.organizationId,
    actorId: user._id,
    module: "auth",
    entityType: "user",
    entityId: user._id.toString(),
    action: "password_reset",
  });

  return { reset: true };
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(userId).select("+passwordHash");
  if (!user) throw new NotFoundError("User not found");
  const ok = await comparePassword(currentPassword, user.passwordHash);
  if (!ok) throw new UnauthorizedError("Current password is incorrect");

  user.passwordHash = await hashPassword(newPassword);
  user.permissionsVersion += 1;
  await user.save();

  await writeAudit({
    organizationId: user.organizationId,
    actorId: user._id,
    module: "auth",
    entityType: "user",
    entityId: user._id.toString(),
    action: "password_change",
  });

  return { changed: true };
}

export async function sendEmailVerification(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new NotFoundError("User not found");
  if (user.emailVerified) return { sent: true, alreadyVerified: true };

  const raw = randomToken(32);
  await EmailVerification.create({
    userId: user._id,
    email: user.email,
    tokenHash: hashToken(raw),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  const verifyUrl = frontendUrl(`/verify-email/${raw}`);
  const tpl = verificationEmail(user.name, verifyUrl);
  await sendEmail({ to: user.email, subject: tpl.subject, html: tpl.html });
  return { sent: true };
}

export async function verifyEmail(token: string) {
  const record = await EmailVerification.findOne({
    tokenHash: hashToken(token),
    verifiedAt: null,
    expiresAt: { $gt: new Date() },
  });
  if (!record) throw new ValidationAppError("Invalid or expired verification token");

  const user = await User.findById(record.userId);
  if (!user) throw new NotFoundError("User not found");

  user.emailVerified = true;
  user.emailVerifiedAt = new Date();
  await user.save();
  record.verifiedAt = new Date();
  await record.save();

  const tpl = welcomeEmail(user.name, frontendUrl("/login"));
  await sendEmail({ to: user.email, subject: tpl.subject, html: tpl.html });

  return { verified: true };
}

export async function sendOtp(input: {
  email?: string;
  phone?: string;
  purpose: "login" | "verify_email" | "reset_password" | "transaction";
  userId?: string;
}) {
  const user = input.userId
    ? await User.findById(input.userId)
    : input.email
      ? await User.findOne({ email: input.email.toLowerCase() })
      : null;

  const otp = generateOtp(6);
  await Otp.create({
    userId: user?._id,
    email: input.email || user?.email,
    phone: input.phone || user?.phone,
    purpose: input.purpose,
    codeHash: hashOtp(otp),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  if (user?.email || input.email) {
    const tpl = otpEmail(user?.name || "", otp, input.purpose);
    await sendEmail({
      to: (input.email || user?.email)!,
      subject: tpl.subject,
      html: tpl.html,
    });
  }
  if (input.phone || user?.phone) {
    await waSendOtp((input.phone || user?.phone)!, otp);
  }

  return { sent: true, expiresInSeconds: 600 };
}

export async function verifyOtp(input: {
  email?: string;
  phone?: string;
  purpose: string;
  code: string;
}) {
  const filter: Record<string, unknown> = {
    purpose: input.purpose,
    consumedAt: null,
    expiresAt: { $gt: new Date() },
  };
  if (input.email) filter.email = input.email.toLowerCase();
  if (input.phone) filter.phone = input.phone;

  const record = await Otp.findOne(filter).sort({ createdAt: -1 });
  if (!record) throw new ValidationAppError("OTP not found or expired");
  if (record.attempts >= record.maxAttempts) {
    throw new ValidationAppError("OTP attempts exceeded");
  }

  record.attempts += 1;
  if (record.codeHash !== hashOtp(input.code)) {
    await record.save();
    throw new ValidationAppError("Invalid OTP");
  }

  record.consumedAt = new Date();
  await record.save();
  return { verified: true, userId: record.userId };
}

export async function listSessions(userId: string) {
  return Session.find({ userId, revokedAt: null }).sort({ lastActiveAt: -1 }).limit(50);
}

export async function revokeSession(userId: string, sessionId: string) {
  const session = await Session.findOne({ _id: sessionId, userId });
  if (!session) throw new NotFoundError("Session not found");
  session.revokedAt = new Date();
  await session.save();
  await RefreshToken.updateMany(
    { family: session.refreshFamily, revokedAt: null },
    { revokedAt: new Date() },
  );
  return { revoked: true };
}

export async function revokeAllSessions(userId: string, exceptFamily?: string) {
  const filter: Record<string, unknown> = { userId, revokedAt: null };
  if (exceptFamily) filter.refreshFamily = { $ne: exceptFamily };
  await Session.updateMany(filter, { revokedAt: new Date() });
  await RefreshToken.updateMany(
    { userId, revokedAt: null, ...(exceptFamily ? { family: { $ne: exceptFamily } } : {}) },
    { revokedAt: new Date() },
  );
  return { revoked: true };
}

export { ConflictError };
