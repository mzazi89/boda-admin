import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return process.env.AUTH_SECRET ?? "dev-only-otp-secret";
}

export function guestToken(bookingId: string): string {
  return createHmac("sha256", secret()).update(`guest:${bookingId}`).digest("hex").slice(0, 32);
}

export function verifyGuestToken(bookingId: string, token: string | undefined): boolean {
  if (!token) return false;
  const expected = Buffer.from(guestToken(bookingId));
  const given = Buffer.from(token);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}
