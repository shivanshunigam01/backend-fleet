import { v2 as cloudinary } from "cloudinary";
import { env } from "./env.js";
import { logger } from "./logger.js";

let ready = false;

/** Configure Cloudinary SDK from environment */
export function initCloudinary(): void {
  if (!env.cloudinary.cloudName || !env.cloudinary.apiKey || !env.cloudinary.apiSecret) {
    logger.warn("Cloudinary not configured — media uploads will use local fallback");
    return;
  }

  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
  ready = true;
  logger.info("Cloudinary configured");
}

export function isCloudinaryReady(): boolean {
  return ready;
}

export { cloudinary };
