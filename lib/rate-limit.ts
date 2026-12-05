/**
 * Minimal in-memory fixed-window rate limiter.
 *
 * This protects the login and public feedback endpoints from simple
 * brute-force / spam bursts. It is intentionally dependency-free and
 * process-local: if the app is later deployed behind multiple instances
 * (or on a serverless platform), replace this with a shared store such as
 * Redis / Upstash. See docs/DEPLOYMENT notes.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Remove expired buckets so the map cannot grow without bound. */
function sweep(now: number) {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * @param key      Unique bucket key, e.g. `login:203.0.113.5`
 * @param limit    Maximum requests allowed inside the window
 * @param windowMs Window length in milliseconds
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  if (existing.count > limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { ok: true, remaining: limit - existing.count, retryAfterSeconds: Math.ceil((existing.resetAt - now) / 1000) };
}

/** Best-effort client identity from proxy headers, falling back to a constant. */
export function clientKey(req: Request, scope: string) {
  const h = req.headers;
  const ip =
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    h.get('cf-connecting-ip') ||
    'unknown';
  return `${scope}:${ip}`;
}
