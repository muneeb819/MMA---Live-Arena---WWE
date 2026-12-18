import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

let cachedKey: Buffer | null = null;
let warnedFallback = false;

function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;

  const secret = process.env.ENCRYPTION_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 16)) {
    throw new Error("ENCRYPTION_SECRET must be set to at least 16 characters in production");
  }

  if (secret && secret.length >= 16) {
    cachedKey = crypto.scryptSync(secret, "vicipulse-aes-gcm-salt-v1", 32);
    return cachedKey;
  }

  const fallbackSeed =
    process.env.DATABASE_URL ?? "vicipulse-local-development-fallback-seed";
  if (process.env.NODE_ENV !== "production" && !warnedFallback) {
    warnedFallback = true;
    console.warn("[ViciPulse] ENCRYPTION_SECRET is not set. Using a development-only fallback key.");
  }
  cachedKey = crypto.scryptSync(fallbackSeed, "vicipulse-fallback-salt-v1", 32);
  return cachedKey;
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(serialized: string): string {
  const parts = serialized.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted credential payload");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export function generateGatewayApiKey(): {
  fullKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const random = crypto.randomBytes(24).toString("hex");
  const fullKey = `vp_live_${random}`;
  const keyPrefix = fullKey.slice(0, 16);
  const keyHash = hashApiKey(fullKey);
  return { fullKey, keyPrefix, keyHash };
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

export function sanitizeSecretFromText(text: string, secret?: string): string {
  let out = text.replace(/([?&]pass=)[^&\s]+/gi, "$1[REDACTED]");
  if (secret && secret.length >= 3) {
    out = out.split(secret).join("[REDACTED]");
    out = out.split(encodeURIComponent(secret)).join("[REDACTED]");
  }
  return out;
}
