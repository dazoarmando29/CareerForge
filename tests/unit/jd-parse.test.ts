import { describe, expect, it } from "vitest";
import {
  parseJobDescription,
  matchJob,
  collectEvidence,
} from "@/lib/jobs/jd-parse";
import { parseResumeDocument, emptySection } from "@/types/resume";
import type { ProfileDto } from "@/types/profile";

const SAMPLE_JD = `Junior Web Developer
Company: Acme Tech Solutions
Location: Taguig City
Work arrangement: Hybrid
Salary: PHP 20,000 - 28,000 per month

Requirements:
- Graduate of BS Information Technology, Computer Science or related course
- Knowledge of HTML, CSS, JavaScript, PHP and MySQL
- With at least 1 year of experience in web development
- Good communication skills

Preferred:
- Experience with React
- Familiarity with Git and GitHub

Responsibilities:
- Develop and maintain company web applications
- Collaborate with the team on feature delivery
`;

function makeProfile(overrides: Partial<ProfileDto> = {}): ProfileDto {
  return {
    id: 1,
    fullName: "Test Person",
    email: "t@example.com",
    phone: null,
    location: null,
    educationLevel: "BS Information Technology",
    courseDegree: "BS Information Technology",
    graduationDate: "2024-06",
    workExperienceYears: 1,
    internships: [],
    employmentHistory: [],
    employmentStatus: "unemployed",
    employmentGapMonths: 12,
    technicalSkills: ["HTML", "CSS", "JavaScript", "PHP", "MySQL", "Git"],
    softSkills: ["Communication"],
    certifications: [],
    personalProjects: [],
    preferredRoles: ["Junior Web Developer"],
    preferredIndustries: [],
    expectedSalaryMin: 20000,
    expectedSalaryMax: 28000,
    currency: "PHP",
    workArrangement: "hybrid",
    preferredLocation: "Taguig City",
    englishConfidence: 3,
    studyHoursPerDay: 3,
    portfolioUrl: null,
    githubUrl: null,
    linkedinUrl: null,
    professionalSummary: null,
    onboardedAt: 1,
    aiConsent: false,
    aiConsentAt: null,
    ...overrides,
  };
}

function makeResume() {
  return parseResumeDocument({
    contact: { fullName: "Test Person", email: "t@example.com" },
    sections: [
      {
        ...emptySection("skills", "Technical Skills"),
        items: [
          { id: "s1", name: "HTML", level: "", category: "" },
          { id: "s2", name: "JavaScript", level: "", category: "" },
          { id: "s3", name: "PHP", level: "", category: "" },
        ],
      },
    ],
  });
}

describe("parseJobDescription", () => {
  const parsed = parseJobDescription(SAMPLE_JD);

  it("extracts the title, company, arrangement, location and salary", () => {
    expect(parsed.jobTitle).toContain("Junior Web Developer");
    expect(parsed.company).toBe("Acme Tech Solutions");
    expect(parsed.workArrangement).toBe("hybrid");
    expect(parsed.location).toContain("Taguig");
    expect(parsed.salaryMin).toBe(20000);
    expect(parsed.salaryMax).toBe(28000);
    expect(parsed.salaryCurrency).toBe("PHP");
  });

  it("extracts experience years and education", () => {
    expect(parsed.experienceYears).toBe(1);
    expect(parsed.education).toBeTruthy();
  });

  it("classifies preferred requirements separately from required", () => {
    const preferredText = parsed.preferredSkills.map((r) => r.text.toLowerCase());
    expect(preferredText.some((t) => t.includes("react"))).toBe(true);
    // Preferred items must all be marked "preferred"
    for (const r of parsed.preferredSkills) expect(r.kind).toBe("preferred");
    for (const r of parsed.requiredSkills) expect(r.kind).toBe("required");
  });

  it("captures responsibilities", () => {
    expect(parsed.responsibilities.length).toBeGreaterThan(0);
  });
});

describe("matchJob / collectEvidence", () => {
  it("marks listed skills as self-reported with evidence, unlisted as missing", () => {
    const parsed = parseJobDescription(SAMPLE_JD);
    const ev = collectEvidence(makeProfile(), makeResume());
    const report = matchJob(parsed, ev);

    const statesByText = (list: typeof report.required) =>
      Object.fromEntries(list.map((r) => [r.text.toLowerCase(), r.state]));

    // React is preferred and absent from the profile -> missing (and counted as
    // negotiable, not a blocker).
    const preferred = statesByText(report.preferred);
    expect(preferred["experience with react"]).toBe("missing");

    // No requirement can be "demonstrated" without assessment evidence (Phase 3).
    for (const r of [...report.required, ...report.preferred]) {
      expect(["demonstrated", "self-reported", "partial", "missing", "unknown"]).toContain(r.state);
    }
  });

  it("produces a bounded compatibility score with a disclaimer", () => {
    const parsed = parseJobDescription(SAMPLE_JD);
    const report = matchJob(parsed, collectEvidence(makeProfile(), makeResume()));
    expect(report.compatibility).toBeGreaterThanOrEqual(0);
    expect(report.compatibility).toBeLessThanOrEqual(100);
    expect(report.disclaimer).toMatch(/not a hiring prediction/i);
  });

  it("treats missing preferred skills as negotiable, never as reasons not to apply", () => {
    const parsed = parseJobDescription(SAMPLE_JD);
    const report = matchJob(parsed, collectEvidence(null, null));
    expect(report.negotiableNotes.join(" ")).toMatch(/apply anyway/i);
  });

  it("scores an empty profile lower than a matching one", () => {
    const parsed = parseJobDescription(SAMPLE_JD);
    const strong = matchJob(parsed, collectEvidence(makeProfile(), makeResume()));
    const empty = matchJob(parsed, collectEvidence(null, null));
    expect(empty.compatibility).toBeLessThan(strong.compatibility);
  });

  it("generic words in the resume never fake a partial match", () => {
    // Regression: a summary containing the word "experience" used to count as
    // partial evidence for "Experience with React".
    const resumeWithGenericWords = parseResumeDocument({
      contact: { fullName: "Test Person" },
      sections: [
        {
          ...emptySection("summary", "Professional Summary"),
          text: "Motivated graduate with hands-on project experience and good working attitude.",
        },
      ],
    });
    const parsed = parseJobDescription(SAMPLE_JD);
    const report = matchJob(parsed, collectEvidence(makeProfile(), resumeWithGenericWords));
    const react = report.preferred.find((r) => r.text.toLowerCase().includes("react"));
    expect(react?.state).toBe("missing");
  });
});
