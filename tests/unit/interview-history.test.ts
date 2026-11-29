import { describe, expect, it } from "vitest";
import {
  sessionTrend,
  summarizeHistory,
  type HistorySession,
  type TrendDirection,
} from "@/lib/interview/history";

/**
 * Mock-interview history helpers (PROJECT_SPEC §12 "Historical performance
 * comparison"): per-session deltas and honest cross-session summaries.
 */

const day = (n: number): number => Date.UTC(2026, 0, n);
const s = (id: number, overallScore: number | null, startedAt = day(id)): HistorySession => ({
  id,
  startedAt,
  overallScore,
});

describe("sessionTrend", () => {
  it("returns an empty trend for empty input", () => {
    expect(sessionTrend([])).toEqual([]);
    // Defensive: a non-array input is treated as empty, never a crash.
    expect(sessionTrend(undefined as unknown as HistorySession[])).toEqual([]);
  });

  it("computes deltas in order against the previous scored session", () => {
    const trend = sessionTrend([s(1, 50), s(2, 60), s(3, 55)]);
    expect(trend.map((p) => p.overallScore)).toEqual([50, 60, 55]);
    expect(trend.map((p) => p.delta)).toEqual([null, 10, -5]);
    // Input order (oldest first) is preserved.
    expect(trend.map((p) => p.id)).toEqual([1, 2, 3]);
  });

  it("gives the first session a null delta (nothing to compare yet)", () => {
    const trend = sessionTrend([s(7, 80)]);
    expect(trend).toEqual([{ id: 7, startedAt: day(7), overallScore: 80, delta: null }]);
  });

  it("keeps unscored sessions in the series with null score and null delta", () => {
    const trend = sessionTrend([s(1, 50), s(2, null), s(3, 70), s(4, null)]);
    expect(trend).toEqual([
      { id: 1, startedAt: day(1), overallScore: 50, delta: null },
      { id: 2, startedAt: day(2), overallScore: null, delta: null },
      { id: 3, startedAt: day(3), overallScore: 70, delta: 20 },
      { id: 4, startedAt: day(4), overallScore: null, delta: null },
    ]);
  });

  it("skips unscored sessions when computing a delta (compares to previous scored)", () => {
    const trend = sessionTrend([s(1, 40), s(2, null), s(3, null), s(4, 55)]);
    expect(trend[3].delta).toBe(15);
  });

  it("treats non-finite scores as unscored (defensive parsing)", () => {
    const trend = sessionTrend([
      { id: 1, startedAt: day(1), overallScore: Number.NaN },
      s(2, 60),
      { id: 3, startedAt: day(3), overallScore: Number.POSITIVE_INFINITY },
      s(4, 70),
    ]);
    expect(trend[0]).toEqual({ id: 1, startedAt: day(1), overallScore: null, delta: null });
    expect(trend[1].delta).toBeNull();
    expect(trend[2].overallScore).toBeNull();
    expect(trend[3].delta).toBe(10);
  });

  it("keeps an all-unscored series as null points (no crash, no fake scores)", () => {
    const trend = sessionTrend([s(1, null), s(2, null)]);
    expect(trend).toHaveLength(2);
    expect(trend.every((p) => p.overallScore === null && p.delta === null)).toBe(true);
  });
});

describe("summarizeHistory", () => {
  const emptySummary = {
    count: 0,
    scoredCount: 0,
    average: null,
    best: null,
    worst: null,
    trendDirection: "insufficient-data" as TrendDirection,
  };

  it("handles empty input without inventing numbers", () => {
    expect(summarizeHistory([])).toEqual(emptySummary);
    expect(summarizeHistory(undefined as unknown as HistorySession[])).toEqual(emptySummary);
  });

  it("counts all sessions but averages only the scored ones", () => {
    const summary = summarizeHistory([s(1, 70), s(2, null), s(3, 90)]);
    expect(summary.count).toBe(3);
    expect(summary.scoredCount).toBe(2);
    expect(summary.average).toBe(80);
    expect(summary.best).toBe(90);
    expect(summary.worst).toBe(70);
  });

  it("computes average, best and worst correctly", () => {
    const summary = summarizeHistory([s(1, 60), s(2, 70), s(3, 80)]);
    expect(summary.average).toBe(70);
    expect(summary.best).toBe(80);
    expect(summary.worst).toBe(60);
  });

  it("rounds the average to a whole point", () => {
    // Mean is 63.33… → 63.
    expect(summarizeHistory([s(1, 50), s(2, 60), s(3, 80)]).average).toBe(63);
  });

  it("reports insufficient-data with fewer than 3 scored sessions", () => {
    expect(summarizeHistory([s(1, 40)]).trendDirection).toBe("insufficient-data");
    // Two scored sessions look "improving" but that is not enough data to claim it.
    expect(summarizeHistory([s(1, 40), s(2, 90)]).trendDirection).toBe("insufficient-data");
    // Unscored sessions do not count toward the threshold.
    expect(
      summarizeHistory([s(1, 40), s(2, 90), s(3, null), s(4, null)]).trendDirection
    ).toBe("insufficient-data");
  });

  it("detects an improving sequence (second half average above the first)", () => {
    const summary = summarizeHistory([s(1, 50), s(2, 60), s(3, 70), s(4, 80)]);
    expect(summary.scoredCount).toBe(4);
    expect(summary.trendDirection).toBe("improving");
  });

  it("detects a declining sequence (second half average below the first)", () => {
    const summary = summarizeHistory([s(1, 80), s(2, 70), s(3, 60), s(4, 50)]);
    expect(summary.trendDirection).toBe("declining");
  });

  it("detects flat when both halves average the same", () => {
    expect(summarizeHistory([s(1, 70), s(2, 80), s(3, 70), s(4, 80)]).trendDirection).toBe("flat");
    expect(summarizeHistory([s(1, 65), s(2, 65), s(3, 65)]).trendDirection).toBe("flat");
  });

  it("can already give a direction with exactly 3 scored sessions", () => {
    // Split at floor(n/2): first half [40], second half [50, 60].
    expect(summarizeHistory([s(1, 40), s(2, 50), s(3, 60)]).trendDirection).toBe("improving");
    expect(summarizeHistory([s(1, 60), s(2, 50), s(3, 40)]).trendDirection).toBe("declining");
    // First half [50], second half [40, 60] → 50 vs 50.
    expect(summarizeHistory([s(1, 50), s(2, 40), s(3, 60)]).trendDirection).toBe("flat");
  });

  it("ignores non-finite scores when summarizing (defensive parsing)", () => {
    const summary = summarizeHistory([
      { id: 1, startedAt: day(1), overallScore: Number.NaN },
      s(2, 70),
      s(3, 90),
      s(4, 50),
    ]);
    expect(summary.count).toBe(4);
    expect(summary.scoredCount).toBe(3);
    expect(summary.average).toBe(70); // (70 + 90 + 50) / 3
    expect(summary.best).toBe(90);
    expect(summary.worst).toBe(50);
    // 3 scored sessions: first half [70], second half [90, 50] → 70 vs 70 → flat.
    expect(summary.trendDirection).toBe("flat");
  });
});
