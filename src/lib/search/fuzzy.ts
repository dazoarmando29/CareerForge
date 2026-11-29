/**
 * Pure fuzzy matching helpers for the global search / command palette (spec §27).
 *
 * `fuzzyScore` scores case-insensitive subsequence matches with bonuses for
 * word starts, contiguous runs, prefixes and exact matches. Scoring works on
 * the lowercased forms only, so the score is invariant under case changes in
 * either argument. It is deliberately dependency-free so it can be unit-tested
 * in isolation (tests/unit/fuzzy.test.ts).
 */

// ---------------------------------------------------------------------------
// Types shared by /api/search and the command palette UI
// ---------------------------------------------------------------------------

export type SearchHitType =
  | "page"
  | "resume"
  | "application"
  | "card"
  | "document"
  | "company"
  | "project"
  | "session";

/** One row in the aggregated search response. */
export interface SearchHit {
  type: SearchHitType;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
}

export interface PageDestination {
  title: string;
  href: string;
}

/**
 * The 21 module destinations of CareerForge AI (spec §27). Matched by
 * `fuzzyScore` with type "page"; pages always win score ties so quick jump
 * stays predictable. Shared by /api/search and the command palette.
 */
export const PAGE_DESTINATIONS: readonly PageDestination[] = [
  { title: "Overview", href: "/" },
  { title: "My Profile", href: "/profile" },
  { title: "Resume Studio", href: "/resume-studio" },
  { title: "Resume Analysis", href: "/resume-analysis" },
  { title: "Job Matching", href: "/job-matching" },
  { title: "Company Research", href: "/company-research" },
  { title: "Interview Coach", href: "/interview-coach" },
  { title: "Answer Bank", href: "/answer-bank" },
  { title: "Interview Day", href: "/interview-day" },
  { title: "Technical Assessments", href: "/technical-assessments" },
  { title: "Coding Playground", href: "/coding-playground" },
  { title: "Learning Roadmap", href: "/learning-roadmap" },
  { title: "Career Paths", href: "/career-paths" },
  { title: "Job Tracker", href: "/job-tracker" },
  { title: "Job Discovery", href: "/job-discovery" },
  { title: "Portfolio", href: "/portfolio" },
  { title: "AI Career Mentor", href: "/mentor" },
  { title: "Documents", href: "/documents" },
  { title: "Salary Assistant", href: "/salary" },
  { title: "Progress Analytics", href: "/progress-analytics" },
  { title: "Settings", href: "/settings" },
];

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

const SCORE = {
  /** Points per matched character. */
  char: 1,
  /** Match continues the previous matched character ("con" in "console"). */
  contiguous: 8,
  /** Match sits at the start of a word ("jd" in "Job Discovery"). */
  wordStart: 10,
  /** Match sits at the start of the whole string. */
  start: 12,
  /** Whole query is a prefix of the target. */
  prefix: 25,
  /** Target equals the query exactly. */
  exact: 50,
  /** Max bonus for shorter targets (tighter matches), scaled by length gap. */
  maxShort: 10,
};

/** Characters that start a new "word" for bonus purposes. */
const SEPARATORS = new Set([" ", "-", "_", "/", "\\", ":", ",", ".", "|", "(", ")", "[", "]", "&"]);

/** Bonus for how "visible" the character at `index` is within the target. */
function positionalBonus(t: string, index: number): number {
  if (index === 0) return SCORE.start;
  return SEPARATORS.has(t[index - 1]) ? SCORE.wordStart : 0;
}

/**
 * Greedy left-to-right subsequence match. Returns 0 when `q` is not a
 * subsequence of `t`.
 */
function greedyScore(q: string, t: string): number {
  let score = 0;
  let cursor = 0;
  let prevMatch = -2;
  for (const char of q) {
    const found = t.indexOf(char, cursor);
    if (found === -1) return 0;
    score += SCORE.char + positionalBonus(t, found);
    if (found === prevMatch + 1) score += SCORE.contiguous;
    prevMatch = found;
    cursor = found + 1;
  }
  return score;
}

/**
 * Score every occurrence where `q` appears as a contiguous substring of `t`
 * and keep the best one (later occurrences can sit on a word start).
 */
function substringScore(q: string, t: string): number {
  let best = 0;
  let from = t.indexOf(q);
  while (from !== -1) {
    let score = 0;
    for (let i = 0; i < q.length; i++) {
      score += SCORE.char + positionalBonus(t, from + i);
      if (i > 0) score += SCORE.contiguous;
    }
    if (score > best) best = score;
    from = t.indexOf(q, from + 1);
  }
  return best;
}

/**
 * Score how well `query` matches `target`.
 *
 * - Case-insensitive subsequence match ("rsm" matches "Resume"). The score is
 *   computed from the lowercased forms only, so it is invariant under case
 *   changes of either argument.
 * - Bonuses for word starts, contiguous runs, prefixes and exact matches;
 *   shorter targets rank above longer ones for the same match.
 * - Returns 0 when there is no match at all.
 * - An empty (or whitespace-only) query scores 1 against any target: it
 *   "matches everything" at the lowest possible rank.
 */
export function fuzzyScore(query: string, target: string): number {
  const q = query.trim().toLowerCase();
  const t = target.toLowerCase();
  if (q.length === 0) return 1;
  if (t.length === 0 || q.length > t.length) return 0;

  const best = Math.max(greedyScore(q, t), substringScore(q, t));
  if (best <= 0) return 0;

  let score = best;
  if (t === q) score += SCORE.exact;
  else if (t.startsWith(q)) score += SCORE.prefix;
  score += Math.max(0, SCORE.maxShort - (t.length - q.length));
  return score;
}

// ---------------------------------------------------------------------------
// Multi-key item search
// ---------------------------------------------------------------------------

export interface ScoredItem<T> {
  item: T;
  score: number;
}

/**
 * Rank `items` against `query`, scoring each item by its best-matching key.
 * Matches with score 0 are dropped; results are sorted by score descending
 * (ties keep their original order). `limit` caps the result count when given.
 */
export function searchItems<T>(
  query: string,
  items: T[],
  keys: (item: T) => string[],
  limit?: number
): Array<ScoredItem<T>> {
  const scored: Array<ScoredItem<T> & { index: number }> = [];
  items.forEach((item, index) => {
    let best = 0;
    for (const key of keys(item)) {
      const score = fuzzyScore(query, key);
      if (score > best) best = score;
    }
    if (best > 0) scored.push({ item, score: best, index });
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const capped = typeof limit === "number" ? scored.slice(0, Math.max(0, limit)) : scored;
  return capped.map(({ item, score }) => ({ item, score }));
}
