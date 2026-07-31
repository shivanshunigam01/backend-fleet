import { env } from "./env.js";

/**
 * AiSensy WhatsApp config placeholder.
 * Service layer lives in `src/whatsapp` — no live calls until keys are set.
 */
export const aisensyConfig = {
  apiKey: env.aisensy.apiKey,
  campaignName: env.aisensy.campaignName,
  baseUrl: env.aisensy.baseUrl,
  enabled: Boolean(env.aisensy.apiKey && env.aisensy.baseUrl),
} as const;
