import { getMailer } from "../config/smtp.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { SmtpError } from "../utils/AppError.js";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
};

/** Send email via Nodemailer (throws SmtpError on hard failure when configured) */
export async function sendEmail(input: SendEmailInput): Promise<boolean> {
  const transporter = getMailer();
  if (!transporter) {
    logger.warn(`Email skipped (SMTP not ready): ${input.subject} → ${input.to}`);
    return false;
  }

  try {
    await transporter.sendMail({
      from: env.smtp.from || env.smtp.user,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    return true;
  } catch (err) {
    logger.error("SMTP send failed", { error: (err as Error).message });
    throw new SmtpError("Failed to send email", { detail: (err as Error).message });
  }
}
