type Bucket = { stamps: number[] };

const buckets = new Map<string, Bucket>();

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const id = key.trim().slice(0, 128) || "unknown";
  const windowStart = now - windowMs;
  const bucket = buckets.get(id) ?? { stamps: [] };
  const recent = bucket.stamps.filter((stamp) => stamp > windowStart);

  if (recent.length >= limit) {
    buckets.set(id, { stamps: recent });
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  recent.push(now);
  buckets.set(id, { stamps: recent });

  if (buckets.size > 20_000) {
    const first = buckets.keys().next().value;
    if (first) buckets.delete(first);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
