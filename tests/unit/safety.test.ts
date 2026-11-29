import { describe, expect, it } from "vitest";
import { checkPostingSafety } from "@/lib/jobs/safety";

describe("checkPostingSafety", () => {
  it("flags payment requests as high risk", () => {
    const report = checkPostingSafety({
      text: "We are hiring data encoders. Please pay a registration fee of 500 pesos via GCash to proceed.",
      companyName: "Some Co",
    });
    expect(report.riskLevel).toBe("high-risk");
    expect(report.flags.some((f) => f.id === "money-request" && f.severity === "high")).toBe(true);
  });

  it("flags credential harvesting", () => {
    const report = checkPostingSafety({
      text: "Send us your online banking password and OTP for salary processing. Data encoders needed.",
    });
    expect(report.flags.some((f) => f.id === "credentials-request")).toBe(true);
    expect(report.riskLevel).toBe("high-risk");
  });

  it("flags recruitment-based compensation (pyramiding)", () => {
    const report = checkPostingSafety({
      text: "Earn 5000 per day. Recruit 3 people to join your downline and get paid through matrix cycler payouts.",
    });
    expect(report.flags.some((f) => f.id === "pyramiding")).toBe(true);
  });

  it("flags unrealistic pay claims and pressure tactics as medium", () => {
    const report = checkPostingSafety({
      text: "Earn up to 30000 per week doing simple tasks! Hurry, limited slots, first 10 applicants only, no interview needed.",
    });
    expect(report.flags.some((f) => f.id === "income-claim")).toBe(true);
    expect(report.flags.some((f) => f.id === "pressure-tactics")).toBe(true);
    expect(["warning", "high-risk"]).toContain(report.riskLevel);
  });

  it("flags early government ID requests", () => {
    const report = checkPostingSafety({
      text: "Junior developer needed. Submit your SSS number and TIN number with your application today.",
    });
    expect(report.flags.some((f) => f.id === "sensitive-data")).toBe(true);
  });

  it("notes a free email domain as LOW severity only — not a verdict", () => {
    const report = checkPostingSafety({
      text: "We are hiring a junior web developer to build and maintain company websites using HTML, CSS, and JavaScript. Send your resume to hr@gmail.com.",
      contactEmail: "hr@gmail.com",
      companyName: "Small Business PH",
    });
    const freeEmail = report.flags.find((f) => f.id === "free-email");
    expect(freeEmail?.severity).toBe("low");
    expect(freeEmail?.detail).toMatch(/NOT a red flag/i);
    expect(report.riskLevel).not.toBe("high-risk");
  });

  it("produces positive signals for a clean, detailed posting", () => {
    const report = checkPostingSafety({
      text: "We are hiring an IT Support Specialist. Responsibilities: troubleshoot Windows workstations, manage tickets, support users. Salary: PHP 20,000 - 25,000 per month. Requirements: BS IT graduate, networking basics.",
      contactEmail: "careers@realcompany.com.ph",
      companyName: "Real Company PH",
      postingUrl: "https://realcompany.com.ph/careers/it-support",
      salaryMin: 20000,
      salaryMax: 25000,
    });
    expect(report.riskLevel).toBe("clean");
    expect(report.positiveSignals.length).toBeGreaterThanOrEqual(3);
  });

  it("always includes the disclaimer and never declares fraud", () => {
    const report = checkPostingSafety({ text: "Pay a fee now to get hired immediately." });
    expect(report.disclaimer).toMatch(/not a verdict/i);
    expect(report.disclaimer).toMatch(/do not proceed/i);
    const allText = JSON.stringify(report).toLowerCase();
    expect(allText).not.toMatch(/"is (a )?(scam|fraud)"/);
  });
});
