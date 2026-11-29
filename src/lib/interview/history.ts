/**
 * Pure helpers for mock-interview history (PROJECT_SPEC §12: "Historical
 * performance comparison"). No I/O, no framework imports — unit-testable.
 *
 * Honest by design: with fewer than three scored sessions the trend direction
 * is "insufficient-data" instead of a conclusion the numbers cannot support.
 */

export interface HistorySession {
  id: number;
  startedAt: number;
  overallScore: number | null;
}

export interface TrendPoint {
  id: number;
  startedAt: number;
  /** Null when the session was never scored (no stored feedback). */
  overallScore: number | null;
  /**
   * Points gained/lost vs the previous *scored* session. Null for the first
   * session and for unscored sessions (nothing honest to compare).
   */
  delta: number | null;
}

export type TrendDirection = "improving" | "declining" | "flat" | "insufficient-data";

export interface HistorySummary {
  /** All sessions, scored or not. */
  count: number;
  /** Sessions with a stored overall score. */
  scoredCount: number;
  /** Mean of the scored overall scores, rounded to a whole point. Null when none scored. */
  average: number | null;
  /** Highest scored overall score. Null when none scored. */
  best: number | null;
  /** Lowest scored overall score. Null when none scored. */
  worst: number | null;
  trendDirection: TrendDirection;
}

/** Float-safety band when comparing half averages for "flat". */
const EPSILON = 1e-9;

function isScored(score: unknown): score is number {
  return typeof score === "number" && Number.isFinite(score);
}

/**
 * Chronological score series with per-step deltas. Input order is treated as
 * chronological (oldest first). Unscored sessions are kept in the series with
 * `overallScore: null` and `delta: null`; each scored session's delta is the
 * change vs the previous *scored* session.
 */
export function sessionTrend(sessions: Array<{ id: number; startedAt: number; overallScore: number | null }>): TrendPoint[] {
  const list = Array.isArray(sessions) ? sessions : [];
  const trend: TrendPoint[] = [];
  let previousScored: number | null = null;

  for (const session of list) {
    if (!session || typeof session !== "object") continue;
    const score = isScored(session.overallScore) ? session.overallScore : null;
    trend.push({
      id: session.id,
      startedAt: session.startedAt,
      overallScore: score,
      delta: score !== null && previousScored !== null ? score - previousScored : null,
    });
    if (score !== null) previousScored = score;
  }
  return trend;
}

/**
 * Summary stats over the same session series. The trend direction compares the
 * average of the first half of scored sessions (oldest) with the average of the
 * second half (newest), split at floor(n/2). Under 3 scored sessions the
 * direction is "insufficient-data" — no trend is claimed from thin data.
 */
export function summarizeHistory(sessions: Array<{ id: number; startedAt: number; overallScore: number | null }>): HistorySummary {
  const list = Array.isArray(sessions) ? sessions : [];
  const scores: number[] = [];
  for (const session of list) {
    if (session && isScored(session.overallScore)) scores.push(session.overallScore);
  }

  const count = list.length;
  const scoredCount = scores.length;
  if (scoredCount === 0) {
    return { count, scoredCount: 0, average: null, best: null, worst: null, trendDirection: "insufficient-data" };
  }

  const average = Math.round(scores.reduce((sum, score) => sum + score, 0) / scoredCount);
  const best = Math.max(...scores);
  const worst = Math.min(...scores);

  let trendDirection: TrendDirection = "insufficient-data";
  if (scoredCount >= 3) {
    const mid = Math.floor(scoredCount / 2);
    const firstHalf = scores.slice(0, mid);
    const secondHalf = scores.slice(mid);
    const firstAvg = firstHalf.reduce((sum, score) => sum + score, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, score) => sum + score, 0) / secondHalf.length;
    const diff = secondAvg - firstAvg;
    trendDirection = diff > EPSILON ? "improving" : diff < -EPSILON ? "declining" : "flat";
  }

  return { count, scoredCount, average, best, worst, trendDirection };
}
