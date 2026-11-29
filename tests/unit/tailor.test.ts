import { describe, expect, it } from "vitest";
import { tailorResume } from "@/lib/resume/tailor";
import { parseResumeDocument, emptySection } from "@/types/resume";
import type { JobMatchReport } from "@/lib/jobs/jd-parse";
import type { JobRequirement } from "@/types/job";

function req(text: string, state: JobRequirement["state"], kind: "required" | "preferred" = "required"): JobRequirement {
  return { text, kind, category: "skill", state, matchedEvidence: null };
}

function makeMatch(overrides: Partial<JobMatchReport> = {}): JobMatchReport {
  return {
    compatibility: 50,
    required: [req("HTML", "self-reported"), req("React", "missing")],
    preferred: [req("MySQL", "self-reported")],
    matchedCount: 2,
    requiredTotal: 2,
    missingRequired: ["React"],
    missingKeywords: ["React", "Docker"],
    transferableNotes: [],
    negotiableNotes: [],
    possibleDisqualifiers: [],
    studyTopics: [],
    resumeChanges: [],
    disclaimer: "test",
    ...overrides,
  };
}

function makeMaster() {
  return parseResumeDocument({
    contact: { fullName: "Test Person", headline: "Aspiring Developer", email: "t@e.com" },
    sections: [
      {
        ...emptySection("skills", "Technical Skills"),
        items: [
          { id: "s1", name: "Git", level: "", category: "" },
          { id: "s2", name: "HTML", level: "", category: "" },
        ],
      },
      {
        ...emptySection("experience", "Work Experience"),
        items: [
          {
            id: "e1",
            role: "Intern",
            company: "Acme",
            location: "",
            startDate: "2023",
            endDate: "2024",
            current: false,
            bullets: ["Built pages with MySQL reports and Docker test setups"],
          },
        ],
      },
    ],
  });
}

describe("tailorResume (honest tailoring)", () => {
  it("never modifies the master document", () => {
    const master = makeMaster();
    const snapshot = JSON.stringify(master);
    tailorResume(master, {
      jobTitle: "Junior Web Developer",
      companyName: "Acme PH",
      match: makeMatch(),
      jobKeywords: ["HTML", "MySQL", "Docker"],
    });
    expect(JSON.stringify(master)).toBe(snapshot);
  });

  it("surfaces keywords that exist in the user's own content but not in skills", () => {
    const result = tailorResume(makeMaster(), {
      jobTitle: "Junior Web Developer",
      companyName: "Acme PH",
      match: makeMatch(),
      jobKeywords: ["HTML", "MySQL", "Docker"],
    });
    const skills = result.document.sections.find((s) => s.type === "skills");
    const names = skills && skills.type === "skills" ? skills.items.map((i) => i.name.toLowerCase()) : [];
    // MySQL and Docker appear in the experience bullets → surfaced honestly.
    expect(names).toContain("mysql");
    expect(names).toContain("docker");
    expect(result.notes.join(" ")).toMatch(/surfaced 2 skill/i);
  });

  it("NEVER adds keywords absent from the user's content", () => {
    const result = tailorResume(makeMaster(), {
      jobTitle: "Junior Web Developer",
      companyName: "Acme PH",
      match: makeMatch(),
      jobKeywords: ["HTML", "Kubernetes", "Terraform"],
    });
    const skills = result.document.sections.find((s) => s.type === "skills");
    const names = skills && skills.type === "skills" ? skills.items.map((i) => i.name.toLowerCase()) : [];
    expect(names).not.toContain("kubernetes");
    expect(names).not.toContain("terraform");
    // The gap is reported honestly instead.
    expect(result.notes.join(" ")).toMatch(/NOT added/i);
  });

  it("reorders matched skills first", () => {
    const result = tailorResume(makeMaster(), {
      jobTitle: "Web Developer",
      companyName: null,
      match: makeMatch(),
      jobKeywords: ["HTML"],
    });
    const skills = result.document.sections.find((s) => s.type === "skills");
    if (skills && skills.type === "skills") {
      const first = skills.items[0].name.toLowerCase();
      expect(["html", "mysql"]).toContain(first); // matched skill surfaced near top
    }
  });

  it("sets an honest target headline and a descriptive title", () => {
    const result = tailorResume(makeMaster(), {
      jobTitle: "QA Tester",
      companyName: "QA Masters",
      match: makeMatch(),
      jobKeywords: [],
    });
    expect(result.document.contact.headline).toContain("QA Tester");
    expect(result.title).toBe("Tailored — QA Tester (QA Masters)");
    expect(result.notes.join(" ")).toMatch(/master resume was not modified/i);
  });

  it("reminds about unmatched required qualifications", () => {
    const result = tailorResume(makeMaster(), {
      jobTitle: "Dev",
      companyName: "X",
      match: makeMatch(),
      jobKeywords: [],
    });
    expect(result.notes.join(" ")).toMatch(/required qualification/i);
  });
});
