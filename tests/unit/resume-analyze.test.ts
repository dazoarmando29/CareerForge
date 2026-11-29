/**
 * Unit tests for the deterministic resume analyzer: src/lib/resume/analyze.ts.
 *
 * Documents the scoring model: weak resumes score below 70 and surface critical
 * measurable-achievement issues; strong resumes score at least 80 with zero
 * critical issues. Also covers buzzword/tone detection, ATS heading checks,
 * sensitive-information checks, keyword alignment and before/after rewrites.
 */
import { describe, it, expect } from "vitest";
import { alignKeywords, analyzeResume } from "@/lib/resume/analyze";
import {
  emptyResumeDocument,
  resumeDocumentSchema,
  type ResumeDocument,
} from "@/types/resume";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/**
 * A weak resume: no email/phone, non-standard headings for two sections,
 * buzzword-filled summary, five duty-style bullets with no numbers, and only
 * three vague skills.
 */
const weakDoc: ResumeDocument = resumeDocumentSchema.parse({
  contact: { fullName: "Juan Dela Cruz" },
  sections: [
    {
      id: "sec_summary",
      type: "summary",
      title: "About Me",
      text: "I am a team player, hardworking, results-oriented go-getter and self-starter with synergy and dynamic energy.",
    },
    {
      id: "sec_exp",
      type: "experience",
      title: "Work Experience",
      items: [
        {
          id: "exp_1",
          role: "Store Clerk",
          company: "ABC Store",
          bullets: [
            "responsible for managing the inventory system",
            "responsible for handling customer complaints",
            "helped in organizing the filing system",
            "worked on  the daily reports!!",
            "involved in routine clerical tasks",
          ],
        },
      ],
    },
    { id: "sec_edu", type: "education", title: "Learning Path", items: [] },
    {
      id: "sec_skills",
      type: "skills",
      title: "Technical Skills",
      items: [
        { id: "skl_1", name: "MS Office" },
        { id: "skl_2", name: "Internet" },
        { id: "skl_3", name: "Computer Literate" },
      ],
    },
  ],
});

/**
 * A strong resume: standard headings, complete contact block, measurable
 * bullets with real-looking numbers, 8 specific skills and no buzzwords.
 */
const strongDoc: ResumeDocument = resumeDocumentSchema.parse({
  contact: {
    fullName: "Maria Santos",
    headline: "Software Developer",
    email: "maria.santos@example.com",
    phone: "0917 555 0123",
  },
  sections: [
    {
      id: "sec_summary",
      type: "summary",
      title: "Professional Summary",
      text: "Software developer with 3 years of experience building web applications and automating deployment workflows for small teams.",
    },
    {
      id: "sec_exp",
      type: "experience",
      title: "Work Experience",
      items: [
        {
          id: "exp_1",
          role: "Software Developer",
          company: "Acme Corp",
          startDate: "2021",
          endDate: "2023",
          bullets: [
            "Built 12 internal dashboards that cut reporting time by 40%.",
            "Automated deployment pipelines and reduced release time from 2 hours to 20 minutes.",
            "Led a team of 4 developers to deliver a customer portal used by 5,000 users.",
            "Resolved 300 support tickets per quarter with a 98 percent satisfaction score.",
          ],
        },
        {
          id: "exp_2",
          role: "Junior Developer",
          company: "Beta Solutions",
          startDate: "2019",
          endDate: "2021",
          bullets: [
            "Wrote 200 automated test cases that caught 30 regressions before release.",
            "Migrated 8 legacy reports to a new reporting stack, saving 6 hours of manual work weekly.",
            "Documented 25 API endpoints for the internal wiki used by 15 engineers.",
            "Trained 3 new hires on the codebase and review process in their first month.",
          ],
        },
      ],
    },
    {
      id: "sec_edu",
      type: "education",
      title: "Education",
      items: [
        {
          id: "edu_1",
          degree: "BS Computer Science",
          school: "University of the Philippines",
          startDate: "2015",
          endDate: "2019",
        },
      ],
    },
    {
      id: "sec_skills",
      type: "skills",
      title: "Technical Skills",
      items: [
        { id: "skl_1", name: "TypeScript" },
        { id: "skl_2", name: "React" },
        { id: "skl_3", name: "Node.js" },
        { id: "skl_4", name: "PostgreSQL" },
        { id: "skl_5", name: "Docker" },
        { id: "skl_6", name: "Kubernetes" },
        { id: "skl_7", name: "AWS Lambda" },
        { id: "skl_8", name: "GraphQL" },
      ],
    },
  ],
});

// ---------------------------------------------------------------------------
// analyzeResume — weak resume
// ---------------------------------------------------------------------------

describe("analyzeResume on a weak resume", () => {
  const report = analyzeResume(weakDoc);

  it("scores below 70", () => {
    expect(report.overallScore).toBeLessThan(70);
  });

  it("reports engine and summary consistent with the critical count", () => {
    expect(report.engine).toBe("deterministic");
    expect(report.summary).toMatch(/\/100/);
    expect(report.summary).toMatch(/not a hiring guarantee|critical/);
  });

  it("raises a critical 'Measurable Achievements' issue when under 25% of bullets have numbers", () => {
    const issue = report.issues.find((i) => i.category === "Measurable Achievements");
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe("critical");
    expect(issue?.message).toMatch(/Only 0 of 5 bullets/);
  });

  it("classifies weak openers as 'Weak Descriptions' with before/after rewrites", () => {
    const issues = report.issues.filter((i) => i.category === "Weak Descriptions");
    expect(issues.length).toBeGreaterThanOrEqual(1);
    const managing = issues.find(
      (i) => i.before === "responsible for managing the inventory system"
    );
    expect(managing).toBeDefined();
    expect(managing?.after).toBe("Managed the inventory system");
    expect(managing?.after?.startsWith("Managed")).toBe(true);
  });

  it("reports vague and too-few skills as 'Technical Skills Clarity' issues", () => {
    const issues = report.issues.filter(
      (i) => i.category === "Technical Skills Clarity"
    );
    expect(issues.some((i) => /Only 3 skills/.test(i.message))).toBe(true);
    expect(issues.some((i) => /too generic/.test(i.message))).toBe(true);
  });

  it("includes one weighted category score per check, each within 0-100", () => {
    expect(report.categories.map((c) => c.key)).toEqual([
      "ats",
      "formatting",
      "grammar",
      "tone",
      "achievements",
      "skills",
      "fit",
    ]);
    for (const c of report.categories) {
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
      expect(c.explanation.length).toBeGreaterThan(0);
    }
  });
});

// ---------------------------------------------------------------------------
// analyzeResume — strong resume
// ---------------------------------------------------------------------------

describe("analyzeResume on a strong resume", () => {
  const report = analyzeResume(strongDoc);

  it("scores at least 80", () => {
    expect(report.overallScore).toBeGreaterThanOrEqual(80);
  });

  it("has zero critical issues", () => {
    expect(report.issues.filter((i) => i.severity === "critical")).toHaveLength(0);
  });

  it("scores higher than the weak resume", () => {
    expect(report.overallScore).toBeGreaterThan(analyzeResume(weakDoc).overallScore);
  });

  it("does not include keyword alignment without a job description", () => {
    expect(report.keywordAlignment).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Tone / buzzwords
// ---------------------------------------------------------------------------

describe("buzzword detection", () => {
  const report = analyzeResume(weakDoc);

  it("flags overused buzzwords under 'Professional Tone'", () => {
    const issue = report.issues.find(
      (i) => i.category === "Professional Tone" && i.message.includes("team player")
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe("recommended");
    expect(issue?.recommendation).toMatch(/team player/);
  });

  it("flags several buzzwords from the weak summary individually", () => {
    const buzzIssues = report.issues.filter(
      (i) => i.category === "Professional Tone" && /buzzword/.test(i.message)
    );
    expect(buzzIssues.length).toBeGreaterThanOrEqual(3);
  });
});

// ---------------------------------------------------------------------------
// ATS structure checks
// ---------------------------------------------------------------------------

describe("ATS heading checks", () => {
  it("flags non-standard section titles such as 'My Journey'", () => {
    const base = emptyResumeDocument();
    const doc = resumeDocumentSchema.parse({
      ...base,
      contact: { fullName: "Ana Cruz", email: "ana@example.com", phone: "0917 111 2222" },
      sections: base.sections.map((s) =>
        s.type === "experience" ? { ...s, title: "My Journey" } : s
      ),
    });
    const report = analyzeResume(doc);
    const issue = report.issues.find(
      (i) => i.category === "ATS Compatibility" && i.message.includes("My Journey")
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe("recommended");
    expect(issue?.location).toBe("My Journey");
  });

  it("flags missing standard headings as critical ATS issues", () => {
    const report = analyzeResume(weakDoc);
    const missing = report.issues.filter(
      (i) =>
        i.category === "ATS Compatibility" &&
        i.severity === "critical" &&
        /No standard/.test(i.message)
    );
    // "About Me" (summary) and "Learning Path" (education) are non-standard.
    expect(missing.length).toBeGreaterThanOrEqual(2);
  });

  it("flags missing contact email and phone", () => {
    const report = analyzeResume(weakDoc);
    expect(
      report.issues.some(
        (i) =>
          i.category === "ATS Compatibility" &&
          i.severity === "critical" &&
          /email or phone/i.test(i.message)
      )
    ).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Sensitive / unnecessary information
// ---------------------------------------------------------------------------

describe("sensitive information checks", () => {
  const base = emptyResumeDocument();
  const doc = resumeDocumentSchema.parse({
    ...base,
    contact: { fullName: "Ana Cruz", email: "ana@example.com", phone: "0917 111 2222" },
    sections: [
      ...base.sections,
      {
        id: "sec_religion",
        type: "custom",
        title: "Religion",
        items: [{ id: "cus_1", title: "Roman Catholic" }],
      },
      {
        id: "sec_marital",
        type: "custom",
        title: "Marital Status",
        items: [{ id: "cus_2", title: "Single" }],
      },
    ],
  });
  const report = analyzeResume(doc);

  it("raises critical 'Unnecessary Information' issues for sensitive headers", () => {
    for (const title of ["Religion", "Marital Status"]) {
      const issue = report.issues.find(
        (i) =>
          i.category === "Unnecessary Information" &&
          i.severity === "critical" &&
          i.message.includes(title)
      );
      expect(issue, `expected a critical issue for "${title}"`).toBeDefined();
      expect(issue?.location).toBe(title);
    }
  });
});

// ---------------------------------------------------------------------------
// Keyword alignment
// ---------------------------------------------------------------------------

describe("alignKeywords", () => {
  const doc = resumeDocumentSchema.parse({
    contact: { fullName: "Maria Santos", email: "maria@example.com" },
    sections: [
      {
        id: "sec_skills",
        type: "skills",
        title: "Technical Skills",
        items: [
          { id: "skl_1", name: "TypeScript" },
          { id: "skl_2", name: "React" },
          { id: "skl_3", name: "Docker" },
        ],
      },
    ],
  });
  const jobDescription =
    "We are hiring a developer with TypeScript React docker leadership python for the role";
  const result = alignKeywords(doc, jobDescription);

  it("returns matched and missing lists that are disjoint", () => {
    expect(result.matched.length).toBeGreaterThan(0);
    expect(result.missing.length).toBeGreaterThan(0);
    for (const m of result.matched) {
      expect(result.missing).not.toContain(m);
    }
  });

  it("reports coverage as a percentage consistent with the two lists", () => {
    expect(result.coverage).toBeGreaterThanOrEqual(0);
    expect(result.coverage).toBeLessThanOrEqual(100);
    const total = result.matched.length + result.missing.length;
    expect(result.coverage).toBe(Math.round((result.matched.length / total) * 100));
  });

  it("matches keywords actually present in the resume and misses the rest", () => {
    expect(result.matched).toContain("typescript");
    expect(result.matched).toContain("react");
    expect(result.missing).toContain("python");
  });

  it("produces a keyword issue listing the missing terms", () => {
    expect(result.issues.length).toBe(1);
    expect(result.issues[0].category).toBe("Keyword Relevance");
    expect(result.issues[0].message).toMatch(/covers \d+%/);
    expect(result.issues[0].recommendation).toMatch(/truthfully|Never list/);
  });

  it("is exposed on analyzeResume when a job description is provided", () => {
    const report = analyzeResume(strongDoc, { jobDescription });
    expect(report.keywordAlignment).not.toBeNull();
    expect(report.keywordAlignment?.coverage).toBe(
      alignKeywords(strongDoc, jobDescription).coverage
    );
    expect(
      report.categories.some((c) => c.key === "keywords")
    ).toBe(true);
  });
});
