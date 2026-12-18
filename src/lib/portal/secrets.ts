import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * API keys of brands' service accounts, encrypted with AES-256-GCM before they
 * reach the database. The key comes from SECRETS_KEY (any long random string;
 * changing it makes every stored key unreadable, so they'd need entering again).
 */

export function secretsConfigured() {
  return Boolean(process.env.SECRETS_KEY);
}

function key() {
  const raw = process.env.SECRETS_KEY;
  if (!raw) throw new Error("SECRETS_KEY is not set");
  return createHash("sha256").update(raw).digest();
}

/** "v1.iv.tag.ciphertext", each part base64url. */
export function encryptSecret(plain: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decryptSecret(stored: string) {
  const [v, iv, tag, data] = stored.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("unknown secret format");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

export function secretHint(plain: string) {
  return plain.length > 8 ? plain.slice(-4) : null;
}
