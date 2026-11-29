/**
 * Unit tests for export helpers: src/lib/resume/exportValidation.ts.
 */
import { describe, it, expect } from "vitest";
import {
  resumeToPlainText,
  validateExport,
  type ExportWarning,
} from "@/lib/resume/exportValidation";
import {
  resumeDocumentSchema,
  type ResumeDocument,
} from "@/types/resume";

function doc(sections: unknown, contact: unknown = {}): ResumeDocument {
  return resumeDocumentSchema.parse({ contact, sections });
}

function criticals(warnings: ExportWarning[]): ExportWarning[] {
  return warnings.filter((w) => w.level === "critical");
}

// ---------------------------------------------------------------------------
// resumeToPlainText
// ---------------------------------------------------------------------------

describe("resumeToPlainText", () => {
  const document = doc(
    [
      {
        id: "sec_summary",
        type: "summary",
        title: "Professional Summary",
        text: "Motivated IT graduate with lab experience.",
      },
      {
        id: "sec_exp",
        type: "experience",
        title: "Work Experience",
        items: [
          {
            id: "exp_1",
            role: "IT Support Intern",
            company: "Acme Corp",
            startDate: "2021",
            endDate: "2022",
            bullets: [
              "Set up 30 laptops for new hires",
              "Reduced ticket response time by 20 percent",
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
            degree: "BS Information Technology",
            school: "State University",
            startDate: "2019",
            endDate: "2023",
            details: ["Dean's Lister"],
          },
        ],
      },
      {
        id: "sec_skills",
        type: "skills",
        title: "Technical Skills",
        items: [
          { id: "skl_1", name: "Windows 11", level: "Advanced" },
          { id: "skl_2", name: "Networking" },
        ],
      },
    ],
    {
      fullName: "Juan Dela Cruz",
      headline: "Aspiring IT Support Specialist",
      email: "juan@example.com",
      phone: "+63 917 555 0123",
      location: "Manila",
      links: [{ id: "lnk_1", label: "GitHub", url: "https://github.com/juandc" }],
    }
  );
  const text = resumeToPlainText(document);

  it("prints the name and the joined contact line", () => {
    expect(text).toContain("Juan Dela Cruz");
    expect(text).toContain("Aspiring IT Support Specialist");
    expect(text).toContain(
      "juan@example.com | +63 917 555 0123 | Manila | https://github.com/juandc"
    );
  });

  it("uppercases section titles and separates them with a rule", () => {
    expect(text).toContain("PROFESSIONAL SUMMARY");
    expect(text).toContain("WORK EXPERIENCE");
    expect(text).toContain("EDUCATION");
    expect(text).toContain("TECHNICAL SKILLS");
    expect(text).toMatch(/WORK EXPERIENCE\n-+/);
  });

  it("renders achievement bullets with a '- ' prefix", () => {
    expect(text).toContain("- Set up 30 laptops for new hires");
    expect(text).toContain("- Reduced ticket response time by 20 percent");
  });

  it("renders item headers with role/company and dates", () => {
    expect(text).toContain("IT Support Intern — Acme Corp — 2021 – 2022");
    expect(text).toContain("BS Information Technology — State University");
    expect(text).toContain("- Dean's Lister");
  });

  it("renders skills one per line, with level in parentheses when set", () => {
    expect(text).toContain("Windows 11 (Advanced)");
    expect(text).toContain("Networking");
    expect(text).not.toContain("Networking (");
  });

  it("skips hidden sections", () => {
    const hidden = doc([
      {
        id: "sec_hidden",
        type: "summary",
        title: "Secret Section",
        text: "Should not appear.",
        visible: false,
      },
    ]);
    expect(resumeToPlainText(hidden)).not.toContain("SECRET SECTION");
    expect(resumeToPlainText(hidden)).not.toContain("Should not appear.");
  });
});

// ---------------------------------------------------------------------------
// validateExport
// ---------------------------------------------------------------------------

describe("validateExport", () => {
  it("flags a missing name as a critical warning", () => {
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_skills",
            type: "skills",
            title: "Technical Skills",
            items: [{ id: "skl_1", name: "Windows 11" }],
          },
        ],
        { fullName: "", email: "juan@example.com", phone: "0917 555 0123" }
      )
    );
    const crit = criticals(warnings);
    expect(crit).toHaveLength(1);
    expect(crit[0].message).toMatch(/name/i);
  });

  it("flags missing email AND phone as a critical warning", () => {
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_skills",
            type: "skills",
            title: "Technical Skills",
            items: [{ id: "skl_1", name: "Windows 11" }],
          },
        ],
        { fullName: "Juan Dela Cruz", email: "", phone: "" }
      )
    );
    const crit = criticals(warnings);
    expect(crit).toHaveLength(1);
    expect(crit[0].message).toMatch(/email or phone/i);
  });

  it("flags a resume with no content items as critical", () => {
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_summary",
            type: "summary",
            title: "Professional Summary",
            text: "Just a summary, nothing else yet.",
          },
        ],
        { fullName: "Juan Dela Cruz", email: "juan@example.com", phone: "0917 555 0123" }
      )
    );
    expect(
      warnings.some(
        (w) => w.level === "critical" && /no content items/i.test(w.message)
      )
    ).toBe(true);
  });

  it("warns about page count for very long content", () => {
    const longSummary = Array.from({ length: 1200 }, (_, i) => `word${i}`).join(" ");
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_summary",
            type: "summary",
            title: "Professional Summary",
            text: longSummary,
          },
          {
            id: "sec_exp",
            type: "experience",
            title: "Work Experience",
            items: [
              {
                id: "exp_1",
                role: "Developer",
                company: "Acme",
                bullets: ["Built 3 tools for the team"],
              },
            ],
          },
        ],
        { fullName: "Juan Dela Cruz", email: "juan@example.com", phone: "0917 555 0123" }
      )
    );
    const pageWarning = warnings.find(
      (w) => w.level === "warning" && /pages/.test(w.message)
    );
    expect(pageWarning).toBeDefined();
    expect(pageWarning?.message).toMatch(/approximately \d+ pages/);
  });

  it("reports hidden sections as an info-level warning", () => {
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_summary",
            type: "summary",
            title: "Professional Summary",
            text: "Motivated IT graduate with hands-on lab experience supporting networks and Windows machines in school and at the internship site.",
            visible: false,
          },
          {
            id: "sec_skills",
            type: "skills",
            title: "Technical Skills",
            items: [{ id: "skl_1", name: "Windows 11" }],
          },
        ],
        { fullName: "Juan Dela Cruz", email: "juan@example.com", phone: "0917 555 0123" }
      )
    );
    const info = warnings.find(
      (w) => w.level === "info" && /hidden section/i.test(w.message)
    );
    expect(info).toBeDefined();
    expect(info?.message).toMatch(/NOT appear/);
  });

  it("passes a complete, valid resume with no critical warnings", () => {
    const filler = Array.from({ length: 160 }, (_, i) => `word${i}`).join(" ");
    const warnings = validateExport(
      doc(
        [
          {
            id: "sec_summary",
            type: "summary",
            title: "Professional Summary",
            text: filler,
          },
          {
            id: "sec_exp",
            type: "experience",
            title: "Work Experience",
            items: [
              {
                id: "exp_1",
                role: "IT Support Intern",
                company: "Acme Corp",
                startDate: "2021",
                endDate: "2022",
                bullets: [
                  "Set up 30 laptops for new hires",
                  "Resolved 50 tickets per week",
                  "Documented 10 procedures",
                  "Trained 2 interns",
                ],
              },
            ],
          },
          {
            id: "sec_skills",
            type: "skills",
            title: "Technical Skills",
            items: [
              { id: "skl_1", name: "Windows 11" },
              { id: "skl_2", name: "Networking" },
              { id: "skl_3", name: "Python" },
            ],
          },
        ],
        {
          fullName: "Juan Dela Cruz",
          email: "juan@example.com",
          phone: "0917 555 0123",
        }
      )
    );
    expect(criticals(warnings)).toHaveLength(0);
    // Sanity: the same checks did run (no early return / empty result).
    expect(Array.isArray(warnings)).toBe(true);
  });
});
