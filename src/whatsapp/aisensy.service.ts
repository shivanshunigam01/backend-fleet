import { aisensyConfig } from "../config/aisensy.js";
import { logger } from "../config/logger.js";

export type WhatsAppPayload = {
  phone: string;
  templateName?: string;
  campaignName?: string;
  params?: string[];
  mediaUrl?: string;
};

async function dispatch(kind: string, payload: WhatsAppPayload) {
  if (!aisensyConfig.enabled) {
    logger.debug(`WhatsApp ${kind} skipped — AiSensy not configured`, { phone: payload.phone });
    return { ok: false as const, skipped: true as const };
  }
  // Future: POST to AISENSY_BASE_URL with API key from env
  logger.info(`WhatsApp ${kind} stub`, {
    phone: payload.phone,
    campaign: payload.campaignName || aisensyConfig.campaignName,
    template: payload.templateName,
  });
  return { ok: false as const, skipped: true as const };
}

export const sendOTP = (phone: string, otp: string) =>
  dispatch("sendOTP", { phone, templateName: "otp", params: [otp] });

export const sendWelcome = (phone: string, name: string) =>
  dispatch("sendWelcome", { phone, templateName: "welcome", params: [name] });

export const sendTripNotification = (phone: string, tripNumber: string, status: string) =>
  dispatch("sendTripNotification", {
    phone,
    templateName: "trip_update",
    params: [tripNumber, status],
  });

export const sendInvoice = (phone: string, invoiceNumber: string, amount: string) =>
  dispatch("sendInvoice", {
    phone,
    templateName: "invoice",
    params: [invoiceNumber, amount],
  });

export const sendReminder = (phone: string, message: string) =>
  dispatch("sendReminder", { phone, templateName: "reminder", params: [message] });

export async function sendWhatsAppTemplate(payload: WhatsAppPayload) {
  return dispatch("template", payload);
}
