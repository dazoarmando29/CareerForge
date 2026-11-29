/**
 * Calendar helpers for the job tracker's month view (PROJECT_SPEC §20):
 * month grid math (weeks start Monday) and day-bucketing of application
 * events (interviews, follow-ups, application dates). Pure functions —
 * unit tested in tests/unit/calendar.test.ts.
 */

export type CalendarItemKind = "interview" | "follow-up" | "applied";

/** One dated event of an application, ready to render as a day-cell chip. */
export interface CalendarItem {
  /** Application id — used to open the edit dialog for the right record. */
  id: number;
  companyName: string;
  jobTitle: string;
  kind: CalendarItemKind;
  /** Unix-ms timestamp of the event. */
  at: number;
}

/** One cell of the month grid. */
export interface CalendarDay {
  /** Local calendar date of this cell. */
  date: Date;
  /** Local YYYY-MM-DD key (also used to look up day buckets). */
  key: string;
  /** Day of month (1..31). */
  day: number;
  /** Whether this date belongs to the requested month (vs. leading/trailing padding). */
  inMonth: boolean;
  /** Whether this date is the same local day as `today`. */
  isToday: boolean;
}

/** The application fields the calendar needs (matches the tracker's records). */
export interface CalendarApplicationLike {
  id: number;
  companyName: string;
  jobTitle: string;
  appliedAt: number | null;
  interviewAt: number | null;
  followUpAt: number | null;
}

/** Local YYYY-MM-DD key for a date (local time zone, not UTC). */
export function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function daysInMonth(year: number, month: number): number {
  // Day 0 of the next month is the last day of this month.
  return new Date(year, month, 0).getDate();
}

/**
 * Month arithmetic with 1-based months (1 = January … 12 = December).
 * Handles deltas that cross year boundaries in either direction.
 */
export function addMonths(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

/**
 * Builds the month grid as whole weeks (Monday–Sunday), padded with the
 * leading/trailing days of the adjacent months so every week has exactly 7
 * cells. `month` is 1-based; `today` is injectable for deterministic tests.
 */
export function buildMonthGrid(year: number, month: number, today: Date = new Date()): CalendarDay[][] {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`month must be an integer in 1..12, got ${month}`);
  }
  const firstOfMonth = new Date(year, month - 1, 1);
  // Monday-first offset of the first day: Mon → 0 … Sun → 6.
  const lead = (firstOfMonth.getDay() + 6) % 7;
  const totalDays = daysInMonth(year, month);
  const cells = Math.ceil((lead + totalDays) / 7) * 7;

  const weeks: CalendarDay[][] = [];
  for (let i = 0; i < cells; i += 7) {
    const week: CalendarDay[] = [];
    for (let j = 0; j < 7; j++) {
      const index = i + j;
      const date = new Date(year, month - 1, 1 - lead + index);
      week.push({
        date,
        key: dayKey(date),
        day: date.getDate(),
        inMonth: date.getFullYear() === year && date.getMonth() === month - 1,
        isToday: sameLocalDay(date, today),
      });
    }
    weeks.push(week);
  }
  return weeks;
}

/** Within a day: interviews first, then follow-ups, then application dates. */
const KIND_RANK: Record<CalendarItemKind, number> = {
  interview: 0,
  "follow-up": 1,
  applied: 2,
};

/**
 * Buckets application events by local day key for the given month (1-based).
 * Each application contributes up to three items (interviewAt, followUpAt,
 * appliedAt); events outside the month are skipped. Items within a day are
 * ordered interview → follow-up → applied.
 */
export function itemsByDay(
  applications: CalendarApplicationLike[],
  year: number,
  month: number
): Map<string, CalendarItem[]> {
  const buckets = new Map<string, CalendarItem[]>();
  const inMonth = (d: Date) => d.getFullYear() === year && d.getMonth() === month - 1;

  for (const app of applications) {
    const candidates: Array<{ kind: CalendarItemKind; at: number | null }> = [
      { kind: "interview", at: app.interviewAt },
      { kind: "follow-up", at: app.followUpAt },
      { kind: "applied", at: app.appliedAt },
    ];
    for (const { kind, at } of candidates) {
      if (at === null || at === undefined) continue;
      const date = new Date(at);
      if (!inMonth(date)) continue;
      const key = dayKey(date);
      const list = buckets.get(key);
      const item: CalendarItem = {
        id: app.id,
        companyName: app.companyName,
        jobTitle: app.jobTitle,
        kind,
        at,
      };
      if (list) list.push(item);
      else buckets.set(key, [item]);
    }
  }

  for (const list of buckets.values()) {
    list.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.at - b.at || a.id - b.id);
  }
  return buckets;
}

/**
 * Short company label for compact calendar chips: initials of the first two
 * words that start with a letter or digit ("Acme Corp" → "AC"). Falls back
 * to "?" when nothing usable remains after trimming.
 */
export function companyInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}\p{N}]/u.test(w));
  const initials = words
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return initials ? initials.toUpperCase() : "?";
}
