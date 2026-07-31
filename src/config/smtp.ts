import nodemailer from "nodemailer";
import type SMTPTransport from "nodemailer/lib/smtp-transport/index.js";
import { env } from "./env.js";
import { logger } from "./logger.js";

let transporter: nodemailer.Transporter<SMTPTransport.SentMessageInfo> | null = null;

/** Initialize Nodemailer SMTP transport */
export function initMailer(): void {
  if (!env.smtp.host || !env.smtp.user || !env.smtp.password) {
    logger.warn("SMTP not fully configured — outbound email disabled");
    return;
  }

  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: false,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.password,
    },
  });

  logger.info("SMTP mailer configured");
}

export function getMailer() {
  return transporter;
}
