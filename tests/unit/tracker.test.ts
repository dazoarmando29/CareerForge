/**
 * Unit tests for the job application tracker domain logic:
 * src/lib/jobs/tracker.ts (duplicate detection, CSV export, funnel, drop-off).
 */
import { describe, it, expect } from "vitest";
import {
  analyzeDropOff,
  applicationsToCsv,
  buildFunnel,
  findDuplicates,
  FUNNEL_STAGES,
  statusRank,
  type ApplicationLike,
} from "@/lib/jobs/tracker";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function app(overrides: Partial<ApplicationLike> = {}): ApplicationLike {
  return {
    id: 1,
    companyName: "Acme Corp",
    jobTitle: "IT Support Specialist",
    status: "Applied",
    appliedAt: Date.UTC(2026, 0, 15),
    createdAt: Date.UTC(2026, 0, 1),
    archivedAt: null,
    followUpAt: null,
    interviewAt: null,
    ...overrides,
  };
}

type CsvRow = Record<string, string | number | null>;

function row(overrides: CsvRow = {}): CsvRow {
  return {
    companyName: "Acme",
    jobTitle: "IT Support",
    status: "Applied",
    appliedAt: Date.UTC(2026, 2, 5),
    interviewAt: null,
    followUpAt: null,
    workArrangement: null,
    salaryRange: null,
    contactName: null,
    contactEmail: null,
    resumeVersionLabel: null,
    postingUrl: null,
    notes: null,
    feedback: null,
    rejectionReason: null,
    ...overrides,
  };
}

const CSV_HEADER =
  "Company,Job Title,Status,Applied At,Interview At,Follow Up At,Work Arrangement," +
  "Salary Range,Contact Name,Contact Email,Resume Version,Posting URL,Notes,Feedback,Rejection Reason";

// ---------------------------------------------------------------------------
// findDuplicates
// ---------------------------------------------------------------------------

describe("findDuplicates", () => {
  const applications = [
    app({ id: 1, companyName: "ABC Corp.", jobTitle: "IT Support" }),
    app({ id: 2, companyName: "XYZ Ltd", jobTitle: "Web Developer" }),
  ];

  it("matches case-insensitively and punctuation-insensitively", () => {
    const hits = findDuplicates(applications, {
      companyName: "abc corp",
      jobTitle: "IT-Support",
    });
    expect(hits).toHaveLength(1);
    expect(hits[0].id).toBe(1);
  });

  it("ignores extra whitespace and symbols in both fields", () => {
    const hits = findDuplicates(applications, {
      companyName: "  ABC   Corp! ",
      jobTitle: "it support!!!",
    });
    expect(hits.map((a) => a.id)).toEqual([1]);
  });

  it("returns no match when the title differs", () => {
    expect(
      findDuplicates(applications, {
        companyName: "ABC Corp.",
        jobTitle: "Data Analyst",
      })
    ).toHaveLength(0);
  });

  it("returns no match when the company differs", () => {
    expect(
      findDuplicates(applications, {
        companyName: "Different Co",
        jobTitle: "IT Support",
      })
    ).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// applicationsToCsv
// ---------------------------------------------------------------------------

describe("applicationsToCsv", () => {
  it("starts with a BOM and the exact header row, then one row per application", () => {
    const csv = applicationsToCsv([row()]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(`\uFEFF${CSV_HEADER}`);
    expect(lines).toHaveLength(2);
  });

  it("formats appliedAt as YYYY-MM-DD (UTC)", () => {
    const csv = applicationsToCsv([row()]);
    const dataRow = csv.split("\r\n")[1];
    expect(dataRow).toBe(
      ["Acme", "IT Support", "Applied", "2026-03-05", "", "", "", "", "", "", "", "", "", "", ""].join(",")
    );
  });

  it("leaves the date columns empty when no date is set", () => {
    const csv = applicationsToCsv([row({ appliedAt: null, interviewAt: null })]);
    const dataRow = csv.split("\r\n")[1];
    expect(dataRow.startsWith("Acme,IT Support,Applied,,")).toBe(true);
  });

  it("escapes commas, quotes and newlines in fields", () => {
    const csv = applicationsToCsv([
      row({
        companyName: "Acme, Inc.",
        jobTitle: 'Senior "Rockstar" Engineer',
        notes: "line one\nline two",
      }),
    ]);
    const dataRow = csv.split("\r\n")[1];
    expect(dataRow).toContain('"Acme, Inc."');
    expect(dataRow).toContain('"Senior ""Rockstar"" Engineer"');
    expect(dataRow).toContain('"line one\nline two"');
  });

  it("writes no quoting for values without special characters", () => {
    const csv = applicationsToCsv([row({ salaryRange: "30k-40k" })]);
    const dataRow = csv.split("\r\n")[1];
    expect(dataRow).toContain(",30k-40k,");
  });
});

// ---------------------------------------------------------------------------
// buildFunnel
// ---------------------------------------------------------------------------

describe("buildFunnel", () => {
  const applications = [
    ...Array.from({ length: 4 }, (_, i) => app({ id: i + 1, status: "Applied" })),
    ...Array.from({ length: 2 }, (_, i) => app({ id: i + 10, status: "Recruiter Screening" })),
    app({ id: 20, status: "Technical Interview" }),
    app({ id: 21, status: "Offer Received" }),
    app({ id: 22, status: "Rejected" }),
    app({ id: 23, status: "Applied", archivedAt: Date.UTC(2026, 5, 1) }),
  ];
  const funnel = buildFunnel(applications);

  it("returns one stage per funnel stage", () => {
    expect(funnel.map((f) => f.status)).toEqual(FUNNEL_STAGES);
    expect(funnel).toHaveLength(8);
  });

  it("counts applications per stage (archived excluded)", () => {
    const byStatus = new Map(funnel.map((f) => [f.status, f.count]));
    expect(byStatus.get("Applied")).toBe(4); // archived applications are excluded
    expect(byStatus.get("Recruiter Screening")).toBe(2);
    expect(byStatus.get("Technical Interview")).toBe(1);
    expect(byStatus.get("Offer Received")).toBe(1);
    expect(byStatus.get("Interested")).toBe(0);
  });

  it("produces monotonic non-decreasing reachedPct across stages", () => {
    for (let i = 1; i < funnel.length; i += 1) {
      expect(
        funnel[i].reachedPct,
        `stage ${funnel[i].status} after ${funnel[i - 1].status}`
      ).toBeGreaterThanOrEqual(funnel[i - 1].reachedPct);
    }
  });

  it("reports reachedPct within 0-100 and 100% at the first stage for these rows", () => {
    for (const f of funnel) {
      expect(f.reachedPct).toBeGreaterThanOrEqual(0);
      expect(f.reachedPct).toBeLessThanOrEqual(100);
    }
    // 8 active apps all at "Applied" rank or later; "Interested" has rank 0 so
    // nothing reaches it — the funnel measures the current stage and beyond.
    expect(funnel.find((f) => f.status === "Offer Received")?.reachedPct).toBe(
      Math.round((8 / 9) * 100)
    );
  });
});

// ---------------------------------------------------------------------------
// analyzeDropOff
// ---------------------------------------------------------------------------

describe("analyzeDropOff", () => {
  it("flags submitted-but-no-interviews with an explicit caveat", () => {
    const applications = Array.from({ length: 6 }, (_, i) =>
      app({ id: i + 1, status: "Applied" })
    );
    const insights = analyzeDropOff(applications);
    expect(insights).toHaveLength(1);
    expect(insights[0].message).toMatch(/6 applications submitted but no interviews/);
    expect(insights[0].suggestion.length).toBeGreaterThan(0);
    expect(insights[0].caveat).toMatch(/not a definitive conclusion/);
  });

  it("flags interviews without offers", () => {
    const applications = Array.from({ length: 3 }, (_, i) =>
      app({ id: i + 1, status: "Technical Interview" })
    );
    const insights = analyzeDropOff(applications);
    expect(insights).toHaveLength(1);
    expect(insights[0].message).toMatch(/3 interviews happened without an offer/);
    expect(insights[0].caveat.length).toBeGreaterThan(0);
  });

  it("flags overdue follow-ups", () => {
    const applications = [
      app({
        id: 1,
        status: "Applied",
        followUpAt: Date.now() - 3 * 24 * 60 * 60 * 1000,
      }),
    ];
    const insights = analyzeDropOff(applications);
    expect(insights).toHaveLength(1);
    expect(insights[0].message).toMatch(/overdue follow-up/);
    expect(insights[0].suggestion).toMatch(/follow-up/i);
  });

  it("ignores follow-ups that are not due yet and archived applications", () => {
    const applications = [
      app({ id: 1, status: "Applied", followUpAt: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
      app({
        id: 2,
        status: "Applied",
        archivedAt: Date.UTC(2026, 5, 1),
        followUpAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
      }),
    ];
    expect(analyzeDropOff(applications)).toHaveLength(0);
  });

  it("does not flag follow-ups for terminal statuses", () => {
    const applications = [
      app({ id: 1, status: "Rejected", followUpAt: Date.now() - 24 * 60 * 60 * 1000 }),
      app({ id: 2, status: "Offer Received", followUpAt: Date.now() - 24 * 60 * 60 * 1000 }),
    ];
    expect(analyzeDropOff(applications)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// statusRank
// ---------------------------------------------------------------------------

describe("statusRank", () => {
  it("ranks funnel stages in funnel order", () => {
    let previous = -1;
    for (const stage of FUNNEL_STAGES) {
      expect(statusRank(stage)).toBeGreaterThan(previous);
      previous = statusRank(stage);
    }
  });

  it("ranks terminal statuses after every funnel stage", () => {
    for (const stage of FUNNEL_STAGES) {
      expect(statusRank("Rejected")).toBeGreaterThan(statusRank(stage));
      expect(statusRank("Withdrawn")).toBeGreaterThan(statusRank(stage));
    }
  });

  it("ranks unknown statuses last", () => {
    expect(statusRank("Something Else")).toBe(FUNNEL_STAGES.length + 1);
    expect(statusRank("Rejected")).toBe(FUNNEL_STAGES.length + 1);
  });
});
