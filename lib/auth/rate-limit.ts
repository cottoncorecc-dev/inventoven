import { NextRequest } from "next/server";

interface RateBucket {
  timestamps: number[];
}

declare global {
  var _rateLimitStore: Map<string, RateBucket> | undefined;
}

const store: Map<string, RateBucket> =
  global._rateLimitStore ?? (global._rateLimitStore = new Map());

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export function checkRateLimit(params: {
  key: string;
  maxAttempts: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - params.windowMs;

  // Periodic bounded cleanup
  if (store.size > 5000) {
    for (const [k, v] of store.entries()) {
      const fresh = v.timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        store.delete(k);
      } else {
        v.timestamps = fresh;
      }
    }
  }

  const bucket = store.get(params.key) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((t) => t > windowStart);

  if (recent.length >= params.maxAttempts) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + params.windowMs - now) / 1000)
    );
    bucket.timestamps = recent;
    store.set(params.key, bucket);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(now);
  bucket.timestamps = recent;
  store.set(params.key, bucket);

  return {
    allowed: true,
    remaining: Math.max(0, params.maxAttempts - recent.length),
    retryAfterSeconds: 0,
  };
}
