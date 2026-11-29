import { describe, expect, it } from "vitest";
import {
  annualIncomeTax,
  computeSalaryBreakdown,
  compareExpenses,
  compareOffers,
  STATUTORY_SOURCES,
  NEGOTIATION_TIPS,
} from "@/lib/salary/calculator";

describe("annualIncomeTax (TRAIN brackets)", () => {
  it("is zero below the ₱250k threshold", () => {
    expect(annualIncomeTax(240_000)).toBe(0);
    expect(annualIncomeTax(250_000)).toBe(0);
  });
  it("applies 15% over 250k in the first bracket", () => {
    expect(annualIncomeTax(350_000)).toBeCloseTo(15_000, 2);
  });
  it("applies the graduated formula at bracket boundaries", () => {
    expect(annualIncomeTax(400_000)).toBeCloseTo(22_500, 2);
    expect(annualIncomeTax(800_000)).toBeCloseTo(102_500, 2);
    expect(annualIncomeTax(2_000_000)).toBeCloseTo(402_500, 2);
  });
});

describe("computeSalaryBreakdown", () => {
  const b = computeSalaryBreakdown(25_000);

  it("computes all statutory employee shares", () => {
    // SSS 2025: 15% of MSC (25,000 → MSC 25,000), employee 1/3 = 1,250
    expect(b.monthlyDeductions.sss).toBeCloseTo(1250, 2);
    // PhilHealth: 2.5% of 25,000 = 625
    expect(b.monthlyDeductions.philhealth).toBeCloseTo(625, 2);
    // Pag-IBIG: 2% of min(25k, 10k) = 200
    expect(b.monthlyDeductions.pagibig).toBeCloseTo(200, 2);
  });

  it("computes withholding as annual tax / 12", () => {
    // Annual 300k → tax (300k-250k)*0.15 = 7,500 → /12 = 625
    expect(b.monthlyDeductions.withholdingTax).toBeCloseTo(625, 2);
  });

  it("derives net pay and effective rate consistently", () => {
    expect(b.monthlyNet).toBeCloseTo(25_000 - b.monthlyDeductions.total, 2);
    expect(b.effectiveRate).toBeCloseTo((b.monthlyDeductions.total / 25_000) * 100, 1);
  });

  it("labels everything as an estimate with verification notes", () => {
    expect(b.notes.join(" ")).toMatch(/estimate/i);
    expect(b.notes.join(" ")).toMatch(/verify/i);
    for (const s of STATUTORY_SOURCES) {
      expect(s.effectiveDate.length).toBeGreaterThan(4);
      expect(s.source).toMatch(/^https:\/\//);
    }
  });

  it("handles zero and tiny salaries without NaN", () => {
    const zero = computeSalaryBreakdown(0);
    expect(Number.isFinite(zero.monthlyNet)).toBe(true);
    const tiny = computeSalaryBreakdown(5_000);
    expect(tiny.monthlyDeductions.total).toBeGreaterThan(0); // statutory minimums apply
  });
});

describe("compareExpenses", () => {
  it("computes on-site vs remote costs and explains the difference", () => {
    const result = compareExpenses({
      workingDaysPerMonth: 20,
      transportPerDay: 150,
      mealsPerDayOnsite: 100,
      internetMonthly: 1500,
      equipmentMonthly: 500,
      onsiteAllowance: 0,
    });
    expect(result.onSiteMonthly).toBe(5000);
    expect(result.remoteMonthly).toBe(2000);
    expect(result.difference).toBe(3000);
    expect(result.recommendation).toMatch(/3,000|3000/);
    expect(result.assumptions).toMatch(/your inputs/i);
  });

  it("handles allowance offsets", () => {
    const result = compareExpenses({
      workingDaysPerMonth: 20,
      transportPerDay: 100,
      mealsPerDayOnsite: 50,
      internetMonthly: 1000,
      equipmentMonthly: 0,
      onsiteAllowance: 3000,
    });
    expect(result.onSiteMonthly).toBe(0); // 3000 costs - 3000 allowance = 0 (clamped)
  });
});

describe("compareOffers", () => {
  it("ranks by effective monthly package and estimates net", () => {
    const rows = compareOffers([
      { company: "A", role: "Dev", monthlyGross: 25_000, monthsPerYear: 12, hmoCoverage: "HMO", allowances: 0, workArrangement: "On-site", leaveDays: 5, notes: "" },
      { company: "B", role: "Dev", monthlyGross: 22_000, monthsPerYear: 13, hmoCoverage: "HMO + dependents", allowances: 2000, workArrangement: "Hybrid", leaveDays: 10, notes: "" },
    ]);
    // B: 22k*13 + 2k*12 = 286k + 24k = 310k → 25,833/mo effective > A: 25k
    expect(rows[0].company).toBe("B");
    expect(rows[0].annualPackage).toBeCloseTo(310_000, 2);
    expect(rows[0].monthlyNetEstimate).toBeLessThan(22_000);
  });
});

describe("negotiation guidance honesty", () => {
  it("advises honesty and forbids fabricating leverage", () => {
    const text = NEGOTIATION_TIPS.join(" ");
    expect(text).toMatch(/never invent competing offers/i);
    expect(text).toMatch(/honest/i);
    expect(NEGOTIATION_TIPS.length).toBeGreaterThanOrEqual(5);
  });
});
