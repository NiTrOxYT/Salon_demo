const buckets = new Map<string, number[]>();

/**
 * Lightweight in-memory sliding-window rate limiter for public booking endpoints.
 * shortcut: in-memory per container instance; upgrade to Redis/DB table if horizontally scaled.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now(),
): { allowed: boolean; remaining: number } {
  const cutoff = nowMs - windowMs;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    buckets.set(key, recent);
    return { allowed: false, remaining: 0 };
  }

  recent.push(nowMs);
  buckets.set(key, recent);
  return { allowed: true, remaining: maxRequests - recent.length };
}
