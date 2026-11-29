import { describe, expect, it } from "vitest";
import { generateDocument, DOCUMENT_KINDS } from "@/lib/documents/generator";
import { buildDayPrep } from "@/lib/interview/day-prep";
import { PROJECT_BLUEPRINTS, blueprintsForRole } from "@/lib/careers/portfolio-projects";

describe("generateDocument (honest document drafts)", () => {
  it("covers all 12 document kinds", () => {
    expect(DOCUMENT_KINDS).toHaveLength(12);
  });

  it("builds a cover letter from real profile facts only", () => {
    const doc = generateDocument(
      "cover-letter",
      {
        id: 1, fullName: "Juan Dela Cruz", email: "j@e.com", phone: "0917", location: null,
        educationLevel: "BSIT", courseDegree: "BS Information Technology", graduationDate: null,
        workExperienceYears: 0, internships: [], employmentHistory: [], employmentStatus: "unemployed",
        employmentGapMonths: 12, technicalSkills: ["HTML", "MySQL"], softSkills: [],
        certifications: [], personalProjects: ["inventory system"], preferredRoles: ["IT Support Specialist"],
        preferredIndustries: [], expectedSalaryMin: null, expectedSalaryMax: null, currency: "PHP",
        workArrangement: null, preferredLocation: null, englishConfidence: 3, studyHoursPerDay: 2,
        portfolioUrl: null, githubUrl: null, linkedinUrl: null, professionalSummary: null,
        onboardedAt: 1, aiConsent: false, aiConsentAt: null,
      },
      null,
      { companyName: "Acme PH", roleTitle: "IT Support Specialist" }
    );
    expect(doc.body).toContain("Juan Dela Cruz");
    expect(doc.body).toContain("Acme PH");
    expect(doc.body).toContain("HTML");
    // Gap mention must be truthful and visible.
    expect(doc.body).toContain("12-month employment gap");
    // Missing research fact becomes a placeholder, never an invented compliment.
    expect(doc.body).toMatch(/\[ADD ONE REAL FACT/);
  });

  it("uses placeholders and reports missing evidence when data is absent", () => {
    const doc = generateDocument("application-email", null, null, {});
    expect(doc.body).toMatch(/\[YOUR NAME\]/);
    expect(doc.body).toMatch(/\[COMPANY NAME\]/);
    expect(doc.missingEvidence.length).toBeGreaterThan(2);
  });

  it("never auto-sends: every kind carries editing tips", () => {
    for (const kind of DOCUMENT_KINDS) {
      const doc = generateDocument(kind.kind, null, null, {});
      expect(doc.editingTips.length).toBeGreaterThan(0);
      expect(doc.body.length).toBeGreaterThan(20);
    }
  });
});

describe("buildDayPrep (interview day brief)", () => {
  const brief = buildDayPrep({
    companyName: "Acme",
    roleTitle: "IT Support",
    scheduledAt: Date.now() + 86_400_000,
    location: "BGC Taguig",
    format: "on-site",
    companyOverview: null,
    jobSummary: null,
    resumeTitle: "Master Resume",
    technicalTopics: [],
    practicedQuestionTexts: [],
    salaryNote: null,
  });

  it("lists missing items honestly instead of inventing content", () => {
    const overview = brief.sections.find((s) => s.title === "Company overview");
    expect(overview?.missing).toMatch(/no company research/i);
    const role = brief.sections.find((s) => s.title === "Role summary");
    expect(role?.missing).toMatch(/no job description/i);
  });

  it("includes the full checklist and the 15-minute review", () => {
    expect(brief.checklist.length).toBeGreaterThanOrEqual(12);
    expect(brief.checklist.every((c) => c.checked === false)).toBe(true);
    expect(brief.review15Min.reduce((s, r) => s + r.minutes, 0)).toBe(15);
  });

  it("filters the checklist by interview format", () => {
    const onSiteIds = brief.checklist.filter((c) => c.appliesTo === "all" || (Array.isArray(c.appliesTo) && c.appliesTo.includes("on-site"))).map((c) => c.id);
    expect(onSiteIds).toContain("route");
    expect(onSiteIds).not.toContain("camera-mic");
    expect(brief.checklist.map((c) => c.id)).toContain("camera-mic"); // present but not applicable
  });

  it("carries the disclaimer", () => {
    expect(brief.disclaimer).toMatch(/guarantee/i);
  });
});

describe("portfolio blueprints", () => {
  it("includes the spec's example projects", () => {
    const titles = PROJECT_BLUEPRINTS.map((p) => p.title.toLowerCase());
    for (const expected of ["help desk", "inventory", "sales", "expense", "testing portfolio", "api testing", "sql", "full-stack", "network"]) {
      expect(titles.some((t) => t.includes(expected))).toBe(true);
    }
  });

  it("every blueprint is fully specified", () => {
    for (const p of PROJECT_BLUEPRINTS) {
      expect(p.steps.length).toBeGreaterThanOrEqual(3);
      expect(p.testingRequirements.length).toBeGreaterThan(0);
      expect(p.readmeOutline.length).toBeGreaterThan(0);
      expect(p.resumeBullets.length).toBeGreaterThan(0);
      expect(p.interviewQuestions.length).toBeGreaterThan(0);
    }
  });

  it("matches blueprints to roles and falls back gracefully", () => {
    expect(blueprintsForRole("Data Analyst").length).toBeGreaterThan(0);
    expect(blueprintsForRole("Something Unknown").length).toBeGreaterThan(0);
  });
});
