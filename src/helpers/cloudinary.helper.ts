import fs from "fs/promises";
import { cloudinary, isCloudinaryReady } from "../config/cloudinary.js";
import { env } from "../config/env.js";
import { CloudinaryError } from "../utils/AppError.js";

export type UploadResult = {
  url: string;
  publicId: string | null;
  local: boolean;
  originalName: string;
  mimeType: string;
  size: number;
};

/** Upload a local temp file to Cloudinary (or keep local path if Cloudinary unavailable) */
export async function uploadToCloudinary(
  filePath: string,
  options: {
    folder?: string;
    originalName: string;
    mimeType: string;
    size: number;
  },
): Promise<UploadResult> {
  if (!isCloudinaryReady()) {
    const filename = filePath.split(/[/\\]/).pop() || options.originalName;
    return {
      url: `/uploads/${filename}`,
      publicId: null,
      local: true,
      originalName: options.originalName,
      mimeType: options.mimeType,
      size: options.size,
    };
  }

  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: options.folder || env.cloudinary.folder,
      resource_type: "auto",
    });
    await fs.unlink(filePath).catch(() => undefined);
    return {
      url: result.secure_url,
      publicId: result.public_id,
      local: false,
      originalName: options.originalName,
      mimeType: options.mimeType,
      size: options.size,
    };
  } catch (err) {
    throw new CloudinaryError("Cloudinary upload failed", { detail: (err as Error).message });
  }
}
