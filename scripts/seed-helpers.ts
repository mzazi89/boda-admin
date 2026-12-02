import { createCipheriv, createHash, randomBytes } from "node:crypto";

function secret(): string {
  return process.env.AUTH_SECRET ?? "dev-only-insecure-secret-change-me-please-32chars";
}

export function hashPickupCode(bookingId: string, code: string): string {
  return createHash("sha256").update(`${bookingId}:${code}:${secret()}`).digest("hex");
}

export function encryptPickupCode(code: string): string {
  const key = createHash("sha256").update(secret()).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString("base64");
}

/** Mirrors the runtime OTP implementation so seeded live rides are testable. */
export function derivePickupCodeForSeed(bookingId: string) {
  const code = String(1000 + Math.floor(Math.random() * 9000));
  return {
    code,
    hash: hashPickupCode(bookingId, code),
    cipher: encryptPickupCode(code),
  };
}
