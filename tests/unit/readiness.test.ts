/**
 * Unit tests for career readiness scoring: src/lib/scoring/readiness.ts.
 *
 * The score is evidence-based: missing evidence contributes 0 and is always
 * visible as "needs evidence" — never assumed.
 */
import { describe, it, expect } from "vitest";
import {
  activityScore,
  computeReadiness,
  type ReadinessInput,
} from "@/lib/scoring/readiness";

const EMPTY_INPUT: ReadinessInput = {
  resumeQuality: null,
  technicalSkills: null,
  interviewPerformance: null,
  communication: null,
  jobSearchActivity: null,
};

const PERFECT_INPUT: ReadinessInput = {
  resumeQuality: 80,
  technicalSkills: 80,
  interviewPerformance: 80,
  communication: 80,
  jobSearchActivity: 80,
};

describe("computeReadiness with no evidence at all", () => {
  const report = computeReadiness(EMPTY_INPUT);

  it("scores the overall readiness at 0", () => {
    expect(report.overall).toBe(0);
  });

  it("marks every component as needing evidence with a score of 0", () => {
    expect(report.components).toHaveLength(5);
    for (const c of report.components) {
      expect(c.needsEvidence, `${c.key} needsEvidence`).toBe(true);
      expect(c.score, `${c.key} score`).toBe(0);
      expect(c.evidence.length, `${c.key} evidence`).toBeGreaterThan(0);
      expect(c.improvement.length, `${c.key} improvement`).toBeGreaterThan(0);
    }
    expect(report.components.map((c) => c.key)).toEqual([
      "resume",
      "technical",
      "interview",
      "communication",
      "activity",
    ]);
  });

  it("carries a disclaimer that the score is not a guarantee", () => {
    expect(report.disclaimer).toMatch(/not a guarantee/i);
    expect(report.disclaimer).toMatch(/estimate/i);
  });

  it("lists at most 3 top priorities", () => {
    expect(report.topPriorities.length).toBeLessThanOrEqual(3);
    expect(report.topPriorities.length).toBeGreaterThan(0);
  });
});

describe("computeReadiness with full evidence", () => {
  const report = computeReadiness(PERFECT_INPUT);

  it("scores the overall readiness at the weighted average (80)", () => {
    expect(report.overall).toBe(80);
  });

  it("has no component flagged as needing evidence", () => {
    for (const c of report.components) {
      expect(c.needsEvidence, `${c.key} needsEvidence`).toBe(false);
      expect(c.score).toBe(80);
    }
  });

  it("has no top priorities when every component is strong and evidenced", () => {
    expect(report.topPriorities).toHaveLength(0);
  });
});

describe("computeReadiness partial evidence", () => {
  it("treats missing components as 0 in the weighted average", () => {
    const report = computeReadiness({ ...EMPTY_INPUT, resumeQuality: 100 });
    // resume weight is 0.3 of a total weight of 1.0
    expect(report.overall).toBe(30);
  });

  it("keeps the overall score within 0-100", () => {
    const report = computeReadiness({
      resumeQuality: 100,
      technicalSkills: 100,
      interviewPerformance: 100,
      communication: 100,
      jobSearchActivity: 100,
    });
    expect(report.overall).toBe(100);
    expect(report.overall).toBeGreaterThanOrEqual(0);
    expect(report.overall).toBeLessThanOrEqual(100);
  });

  it("every reported priority names a component label and an improvement", () => {
    const report = computeReadiness({
      resumeQuality: 0,
      technicalSkills: 50,
      interviewPerformance: 80,
      communication: 80,
      jobSearchActivity: 80,
    });
    expect(report.topPriorities.length).toBeGreaterThan(0);
    for (const p of report.topPriorities) {
      expect(p).toMatch(/^.+:\s.+$/);
    }
  });

  // Priorities are ordered by weighted gap: the lowest-scoring, highest-weight
  // component comes first ("biggest weighted gap first").
  it("orders priorities by weighted gap (neediest component first)", () => {
    const report = computeReadiness({
      resumeQuality: 0,
      technicalSkills: 50,
      interviewPerformance: 80,
      communication: 80,
      jobSearchActivity: 80,
    });
    expect(report.topPriorities).toHaveLength(2);
    expect(report.topPriorities[0]).toMatch(/^Resume quality:/);
    expect(report.topPriorities[1]).toMatch(/^Technical skills:/);
  });
});

describe("activityScore", () => {
  it("returns 0 for zero activity", () => {
    expect(
      activityScore({ applications: 0, interviews: 0, researches: 0, followUpsDone: 0 })
    ).toBe(0);
  });

  it("sums the documented per-action points", () => {
    expect(
      activityScore({ applications: 5, interviews: 1, researches: 2, followUpsDone: 1 })
    ).toBe(5 * 4 + 1 * 6 + 2 * 3 + 1 * 5);
  });

  it("caps each contribution and the total at 100", () => {
    expect(
      activityScore({
        applications: 1000,
        interviews: 1000,
        researches: 1000,
        followUpsDone: 1000,
      })
    ).toBe(100);
    expect(
      activityScore({ applications: 10, interviews: 5, researches: 5, followUpsDone: 3 })
    ).toBe(100);
    // 40 + 30 + 15 + 15 = 100 exactly at the caps
    expect(
      activityScore({ applications: 10, interviews: 5, researches: 5, followUpsDone: 3 })
    ).toBeLessThanOrEqual(100);
  });
});
