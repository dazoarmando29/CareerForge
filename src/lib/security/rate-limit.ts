/**
 * Small in-memory sliding-window rate limiter.
 *
 * This is a SINGLE-PROCESS limiter: state lives in a module-level Map and is not
 * shared between instances. It is appropriate for the local / single-server
 * deployment this app targets. Multi-instance deployments need a shared store
 * (e.g. Redis) behind the same `rateLimit()` interface.
 *
 * Deliberately dependency-free (no Node-only imports) so it can be imported from
 * Next.js middleware, which runs on the Edge runtime.
 */

export interface RateLimitOptions {
  /** Max requests allowed per sliding window. Default 120. */
  max?: number;
  /** Sliding window length in milliseconds. Default 60_000 (1 minute). */
  windowMs?: number;
}

export interface RateLimitResult {
  /** False when the request exceeds `max` within the window. */
  allowed: boolean;
  /** Requests still allowed in the current window (0 when blocked). */
  remaining: number;
  /** When blocked: ms until the oldest hit leaves the window. Always 0 when allowed. */
  retryAfterMs: number;
}

export const DEFAULT_MAX = 120;
export const DEFAULT_WINDOW_MS = 60_000;

/** Upper bound on tracked keys so memory stays bounded (lazy cleanup + eviction). */
const MAX_KEYS = 1000;
/** Full sweep of expired entries at most this often (lazy cleanup). */
const CLEANUP_INTERVAL_MS = 60_000;

interface Bucket {
  /** Timestamps (ms) of requests currently inside the sliding window, oldest first. */
  hits: number[];
  windowMs: number;
  max: number;
}

const buckets = new Map<string, Bucket>();
let lastCleanupAt = 0;

/** Drop hits that fell out of their window; delete empty buckets. */
function sweep(now: number): void {
  for (const [key, bucket] of buckets) {
    const cutoff = now - bucket.windowMs;
    while (bucket.hits.length > 0 && bucket.hits[0] <= cutoff) {
      bucket.hits.shift();
    }
    if (bucket.hits.length === 0) buckets.delete(key);
  }
  lastCleanupAt = now;
}

/** Evict the least-recently-active bucket (used only at the MAX_KEYS cap). */
function evictOldest(): void {
  let oldestKey: string | null = null;
  let oldestTs = Number.POSITIVE_INFINITY;
  for (const [key, bucket] of buckets) {
    const last = bucket.hits.length > 0 ? bucket.hits[bucket.hits.length - 1] : Number.NEGATIVE_INFINITY;
    if (last < oldestTs) {
      oldestTs = last;
      oldestKey = key;
    }
  }
  if (oldestKey !== null) buckets.delete(oldestKey);
}

/**
 * Record a request against `key` and report whether it fits in the sliding
 * window. Pure-ish and synchronous: only Date.now() is observed, so tests can
 * drive expiry with fake timers.
 *
 * Per-key options come from the latest call for that key.
 */
export function rateLimit(key: string, opts?: RateLimitOptions): RateLimitResult {
  const max = Math.max(1, Math.floor(opts?.max ?? DEFAULT_MAX));
  const windowMs = Math.max(1, Math.floor(opts?.windowMs ?? DEFAULT_WINDOW_MS));
  const now = Date.now();

  // Lazy cleanup: sweep expired entries occasionally instead of on every call.
  if (now - lastCleanupAt >= CLEANUP_INTERVAL_MS) sweep(now);

  let bucket = buckets.get(key);
  if (bucket) {
    bucket.windowMs = windowMs;
    bucket.max = max;
    const cutoff = now - windowMs;
    while (bucket.hits.length > 0 && bucket.hits[0] <= cutoff) {
      bucket.hits.shift();
    }
    if (bucket.hits.length === 0) {
      buckets.delete(key);
      bucket = undefined;
    }
  }

  if (!bucket) {
    if (buckets.size >= MAX_KEYS) {
      sweep(now);
      while (buckets.size >= MAX_KEYS) evictOldest();
    }
    bucket = { hits: [], windowMs, max };
    buckets.set(key, bucket);
  }

  if (bucket.hits.length >= max) {
    // Oldest hit leaves the window at hits[0] + windowMs.
    const retryAfterMs = bucket.hits[0] + windowMs - now;
    return { allowed: false, remaining: 0, retryAfterMs: Math.max(1, retryAfterMs) };
  }

  bucket.hits.push(now);
  return { allowed: true, remaining: max - bucket.hits.length, retryAfterMs: 0 };
}

/** Test helper: forget all rate-limit state. */
export function resetRateLimits(): void {
  buckets.clear();
  lastCleanupAt = 0;
}
