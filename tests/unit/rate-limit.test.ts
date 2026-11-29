/**
 * Unit tests for the in-memory sliding-window rate limiter:
 * src/lib/security/rate-limit.ts
 *
 * Expiry is driven with fake timers (Date.now is faked by vi.useFakeTimers),
 * so the tests are deterministic — no real sleeps.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  rateLimit,
  resetRateLimits,
  DEFAULT_MAX,
  DEFAULT_WINDOW_MS,
} from "@/lib/security/rate-limit";

describe("rateLimit", () => {
  beforeEach(() => {
    resetRateLimits();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    resetRateLimits();
  });

  it("allows up to max requests within the window and counts remaining down", () => {
    for (let i = 0; i < 3; i++) {
      const res = rateLimit("key-a", { max: 3, windowMs: 1_000 });
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(2 - i);
      expect(res.retryAfterMs).toBe(0);
    }
  });

  it("blocks the (max+1)th call with retryAfterMs > 0", () => {
    for (let i = 0; i < 3; i++) {
      expect(rateLimit("key-a", { max: 3, windowMs: 1_000 }).allowed).toBe(true);
    }
    const res = rateLimit("key-a", { max: 3, windowMs: 1_000 });
    expect(res.allowed).toBe(false);
    expect(res.remaining).toBe(0);
    expect(res.retryAfterMs).toBeGreaterThan(0);
  });

  it("keeps separate keys independent", () => {
    for (let i = 0; i < 3; i++) {
      expect(rateLimit("key-a", { max: 3, windowMs: 1_000 }).allowed).toBe(true);
    }
    expect(rateLimit("key-a", { max: 3, windowMs: 1_000 }).allowed).toBe(false);

    // A different key starts with its own full window.
    const other = rateLimit("key-b", { max: 3, windowMs: 1_000 });
    expect(other.allowed).toBe(true);
    expect(other.remaining).toBe(2);
  });

  it("resetRateLimits() clears all state", () => {
    expect(rateLimit("key-a", { max: 1, windowMs: 60_000 }).allowed).toBe(true);
    expect(rateLimit("key-a", { max: 1, windowMs: 60_000 }).allowed).toBe(false);

    resetRateLimits();

    const after = rateLimit("key-a", { max: 1, windowMs: 60_000 });
    expect(after.allowed).toBe(true);
    expect(after.remaining).toBe(0);
  });

  it("allows requests again once the window has expired", () => {
    expect(rateLimit("key-a", { max: 1, windowMs: 100 }).allowed).toBe(true);
    expect(rateLimit("key-a", { max: 1, windowMs: 100 }).allowed).toBe(false);

    // Move past the window: the old hit no longer counts.
    vi.advanceTimersByTime(150);
    expect(rateLimit("key-a", { max: 1, windowMs: 100 }).allowed).toBe(true);
  });

  it("only expires the hits that left the window (sliding, not reset)", () => {
    const opts = { max: 2, windowMs: 100 };
    expect(rateLimit("key-a", opts).allowed).toBe(true); // t=0
    vi.advanceTimersByTime(60);
    expect(rateLimit("key-a", opts).allowed).toBe(true); // t=60 -> window full
    expect(rateLimit("key-a", opts).allowed).toBe(false);

    vi.advanceTimersByTime(50); // t=110: the t=0 hit expired, t=60 is still in-window
    expect(rateLimit("key-a", opts).allowed).toBe(true);
    expect(rateLimit("key-a", opts).allowed).toBe(false);
  });

  it("uses the documented defaults (120 per minute)", () => {
    expect(DEFAULT_MAX).toBe(120);
    expect(DEFAULT_WINDOW_MS).toBe(60_000);

    for (let i = 0; i < DEFAULT_MAX; i++) {
      expect(rateLimit("key-a").allowed).toBe(true);
    }
    expect(rateLimit("key-a").allowed).toBe(false);
  });
});
