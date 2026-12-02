/**
 * Lightweight fixed-window rate limiter.
 *
 * Suitable for a single Node process (local dev, single Vercel instance while
 * warming up). For horizontally scaled deployments swap the store for Upstash
 * Redis / Vercel KV by implementing the same `RateStore` interface - the call
 * sites do not change.
 */

export interface RateResult {
  ok: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export function rateLimit(key: string, limit = 10, windowMs = 60_000): RateResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket: Bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { ok: true, remaining: limit - 1, resetAt: bucket.resetAt, limit };
  }

  existing.count += 1;
  return {
    ok: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    limit,
  };
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}

export function rateLimitMessage(result: RateResult): string {
  const seconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
  return `Too many attempts. Please try again in ${seconds}s.`;
}

/* Pre-configured policies used across the app. */
export const POLICIES = {
  login: { limit: 8, windowMs: 5 * 60_000 },
  register: { limit: 5, windowMs: 15 * 60_000 },
  forgotPassword: { limit: 4, windowMs: 15 * 60_000 },
  booking: { limit: 12, windowMs: 60_000 },
  accept: { limit: 30, windowMs: 60_000 },
  otp: { limit: 6, windowMs: 5 * 60_000 },
  withdrawal: { limit: 4, windowMs: 60 * 60_000 },
  mutation: { limit: 60, windowMs: 60_000 },
} as const;
