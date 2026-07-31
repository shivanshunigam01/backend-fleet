import { v4 as uuidv4 } from "uuid";
import crypto from "crypto";

export function randomId(): string {
  return uuidv4();
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Human-readable sequential-ish code prefix helper */
export function codeWithPrefix(prefix: string, seq: number, pad = 6): string {
  return `${prefix}-${String(seq).padStart(pad, "0")}`;
}
