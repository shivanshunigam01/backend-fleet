import { baseLayout } from "./templates.js";

export function welcomeEmail(name: string, loginUrl: string) {
  return {
    subject: "Welcome to Zentro Fleet",
    html: baseLayout(
      "Welcome aboard",
      `<p>Hi ${name},</p>
       <p>Your Zentro Fleet account is ready.</p>
       <p><a href="${loginUrl}" style="display:inline-block;padding:10px 16px;background:#1d4ed8;color:#fff;border-radius:8px;text-decoration:none;">Sign in</a></p>`,
    ),
  };
}

export function passwordResetEmail(name: string, resetUrl: string) {
  return {
    subject: "Reset your password",
    html: baseLayout(
      "Password reset",
      `<p>Hi ${name},</p>
       <p>We received a request to reset your password. This link expires in 1 hour.</p>
       <p><a href="${resetUrl}">${resetUrl}</a></p>
       <p>If you did not request this, ignore this email.</p>`,
    ),
  };
}

export function otpEmail(name: string, otp: string, purpose: string) {
  return {
    subject: `Your verification code — ${otp}`,
    html: baseLayout(
      "Verification code",
      `<p>Hi ${name || "there"},</p>
       <p>Your OTP for <strong>${purpose}</strong> is:</p>
       <p style="font-size:28px;letter-spacing:6px;font-weight:700;">${otp}</p>
       <p>This code expires in 10 minutes.</p>`,
    ),
  };
}

export function invitationEmail(name: string, inviteUrl: string, orgName: string) {
  return {
    subject: `You're invited to ${orgName}`,
    html: baseLayout(
      "Invitation",
      `<p>Hi ${name},</p>
       <p>You have been invited to join <strong>${orgName}</strong> on Zentro Fleet.</p>
       <p><a href="${inviteUrl}" style="display:inline-block;padding:10px 16px;background:#1d4ed8;color:#fff;border-radius:8px;text-decoration:none;">Accept invitation</a></p>`,
    ),
  };
}

export function verificationEmail(name: string, verifyUrl: string) {
  return {
    subject: "Verify your email",
    html: baseLayout(
      "Email verification",
      `<p>Hi ${name},</p>
       <p>Please verify your email address to activate full access.</p>
       <p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
    ),
  };
}
