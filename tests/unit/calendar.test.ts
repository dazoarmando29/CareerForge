import { describe, it, expect } from "vitest";
import {
  addMonths,
  buildMonthGrid,
  companyInitials,
  dayKey,
  itemsByDay,
  type CalendarApplicationLike,
} from "@/lib/jobs/calendar";

/** Minimal application factory — all dates null unless overridden. */
function app(overrides: Partial<CalendarApplicationLike> = {}): CalendarApplicationLike {
  return {
    id: 1,
    companyName: "Acme Corp",
    jobTitle: "Frontend Developer",
    appliedAt: null,
    interviewAt: null,
    followUpAt: null,
    ...overrides,
  };
}

describe("dayKey", () => {
  it("formats a local date as YYYY-MM-DD with zero padding", () => {
    expect(dayKey(new Date(2026, 10, 5))).toBe("2026-11-05");
    expect(dayKey(new Date(2026, 0, 3))).toBe("2026-01-03");
    expect(dayKey(new Date(2025, 11, 31))).toBe("2025-12-31");
  });
});

describe("addMonths", () => {
  it("steps forward across a year boundary", () => {
    expect(addMonths(2025, 12, 1)).toEqual({ year: 2026, month: 1 });
  });

  it("steps backward across a year boundary", () => {
    expect(addMonths(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });

  it("handles multi-month deltas in both directions", () => {
    expect(addMonths(2026, 6, 8)).toEqual({ year: 2027, month: 2 });
    expect(addMonths(2026, 3, -14)).toEqual({ year: 2025, month: 1 });
  });

  it("stays put with a zero delta", () => {
    expect(addMonths(2026, 7, 0)).toEqual({ year: 2026, month: 7 });
  });
});

describe("buildMonthGrid", () => {
  it("returns whole Monday–Sunday weeks of exactly 7 cells", () => {
    const weeks = buildMonthGrid(2026, 11, new Date(2026, 10, 30));
    expect(weeks.length).toBeGreaterThanOrEqual(4);
    expect(weeks.length).toBeLessThanOrEqual(6);
    for (const week of weeks) {
      expect(week).toHaveLength(7);
      // Weeks start on Monday (getDay() === 1).
      expect(week[0].date.getDay()).toBe(1);
      expect(week[6].date.getDay()).toBe(0);
    }
    // Every week is a contiguous run of local calendar days (DST-safe check).
    for (const week of weeks) {
      for (let i = 1; i < week.length; i++) {
        const prev = week[i - 1].date;
        const nextDay = new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1);
        expect(week[i].key).toBe(dayKey(nextDay));
      }
    }
  });

  it("lays out November 2026 as 6 weeks starting Mon Oct 26", () => {
    const weeks = buildMonthGrid(2026, 11, new Date(2026, 10, 30));
    expect(weeks).toHaveLength(6);
    expect(weeks.flat()).toHaveLength(42);
    const flat = weeks.flat();
    expect(flat[0].key).toBe("2026-10-26");
    expect(flat[flat.length - 1].key).toBe("2026-12-06");
    const inMonth = flat.filter((d) => d.inMonth);
    expect(inMonth).toHaveLength(30);
    expect(inMonth[0].key).toBe("2026-11-01");
    expect(inMonth[inMonth.length - 1].key).toBe("2026-11-30");
  });

  it("lays out February 2026 as 5 weeks with exactly 28 in-month days", () => {
    const weeks = buildMonthGrid(2026, 2, new Date(2026, 1, 10));
    expect(weeks).toHaveLength(5);
    expect(weeks.flat().filter((d) => d.inMonth)).toHaveLength(28);
  });

  it("pads December 2025 with January 2026 days at the end (year boundary)", () => {
    const weeks = buildMonthGrid(2025, 12, new Date(2025, 11, 15));
    const flat = weeks.flat();
    // Dec 1 2025 is a Monday: the grid starts exactly on the 1st.
    expect(flat[0].key).toBe("2025-12-01");
    expect(flat.filter((d) => d.inMonth)).toHaveLength(31);
    const lastWeek = weeks[weeks.length - 1];
    const newYear = lastWeek.find((d) => d.key === "2026-01-01");
    expect(newYear).toBeDefined();
    expect(newYear?.inMonth).toBe(false);
  });

  it("pads January 2026 with December 2025 days at the start (year boundary)", () => {
    const weeks = buildMonthGrid(2026, 1, new Date(2026, 0, 15));
    const firstWeek = weeks[0];
    expect(firstWeek[0].key).toBe("2025-12-29");
    expect(firstWeek.slice(0, 3).every((d) => !d.inMonth && d.key.startsWith("2025-12"))).toBe(true);
    expect(firstWeek[3].key).toBe("2026-01-01");
  });

  it("flags exactly one cell as today, ignoring the time of day", () => {
    const today = new Date(2026, 10, 30, 23, 59, 59);
    const flat = buildMonthGrid(2026, 11, today).flat();
    const todays = flat.filter((d) => d.isToday);
    expect(todays).toHaveLength(1);
    expect(todays[0].key).toBe("2026-11-30");
  });

  it("still highlights today when it falls on a padding cell", () => {
    // Dec 5 2026 is a trailing pad cell of the November 2026 grid.
    const flat = buildMonthGrid(2026, 11, new Date(2026, 11, 5)).flat();
    const todays = flat.filter((d) => d.isToday);
    expect(todays).toHaveLength(1);
    expect(todays[0].key).toBe("2026-12-05");
    expect(todays[0].inMonth).toBe(false);
  });

  it("rejects months outside 1..12", () => {
    expect(() => buildMonthGrid(2026, 0)).toThrow(RangeError);
    expect(() => buildMonthGrid(2026, 13)).toThrow(RangeError);
  });
});

describe("itemsByDay", () => {
  it("buckets interview, follow-up and application dates by local day", () => {
    const applications = [
      app({
        id: 7,
        appliedAt: new Date(2026, 10, 3, 9).getTime(),
        interviewAt: new Date(2026, 10, 12, 10).getTime(),
        followUpAt: new Date(2026, 10, 20, 16).getTime(),
      }),
    ];
    const byDay = itemsByDay(applications, 2026, 11);

    expect(byDay.get("2026-11-12")).toEqual([
      { id: 7, companyName: "Acme Corp", jobTitle: "Frontend Developer", kind: "interview", at: applications[0].interviewAt! },
    ]);
    expect(byDay.get("2026-11-20")?.[0].kind).toBe("follow-up");
    expect(byDay.get("2026-11-03")?.[0].kind).toBe("applied");
    expect(byDay.size).toBe(3);
  });

  it("orders a day interview → follow-up → applied regardless of time", () => {
    const byDay = itemsByDay(
      [
        app({
          appliedAt: new Date(2026, 10, 5, 9).getTime(),
          interviewAt: new Date(2026, 10, 5, 15).getTime(),
          followUpAt: new Date(2026, 10, 5, 12).getTime(),
        }),
      ],
      2026,
      11
    );
    expect(byDay.get("2026-11-05")?.map((i) => i.kind)).toEqual(["interview", "follow-up", "applied"]);
  });

  it("skips applications with no dates and empty inputs", () => {
    expect(itemsByDay([app()], 2026, 11).size).toBe(0);
    expect(itemsByDay([], 2026, 11).size).toBe(0);
  });

  it("excludes events outside the requested month", () => {
    const applications = [
      app({
        id: 1,
        appliedAt: new Date(2026, 9, 31, 8).getTime(), // Oct 31 — before
        interviewAt: new Date(2026, 11, 1, 10).getTime(), // Dec 1 — after
        followUpAt: new Date(2026, 10, 15, 10).getTime(), // Nov 15 — inside
      }),
    ];
    const byDay = itemsByDay(applications, 2026, 11);
    expect(byDay.size).toBe(1);
    expect(byDay.get("2026-11-15")?.[0].kind).toBe("follow-up");
  });

  it("filters by month across year boundaries", () => {
    const newYearsDay = app({ id: 2, interviewAt: new Date(2026, 0, 1, 10).getTime() });
    expect(itemsByDay([newYearsDay], 2025, 12).size).toBe(0); // Dec 2025
    expect(itemsByDay([newYearsDay], 2026, 1).get("2026-01-01")).toHaveLength(1); // Jan 2026
  });

  it("collects multiple applications on the same day", () => {
    const byDay = itemsByDay(
      [
        app({ id: 1, interviewAt: new Date(2026, 10, 9, 11).getTime() }),
        app({ id: 2, interviewAt: new Date(2026, 10, 9, 14).getTime() }),
      ],
      2026,
      11
    );
    const items = byDay.get("2026-11-09") ?? [];
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.id)).toEqual([1, 2]);
  });
});

describe("companyInitials", () => {
  it("takes initials of the first two words", () => {
    expect(companyInitials("Acme Corp")).toBe("AC");
    expect(companyInitials("Netflix")).toBe("N");
    expect(companyInitials("Procter & Gamble")).toBe("PG");
  });

  it("trims extra whitespace and uppercases", () => {
    expect(companyInitials("  acme   corp ")).toBe("AC");
    expect(companyInitials("123 Studios")).toBe("1S");
  });

  it("falls back to ? when nothing usable remains", () => {
    expect(companyInitials("")).toBe("?");
    expect(companyInitials("   ")).toBe("?");
    expect(companyInitials("&&")).toBe("?");
  });
});
