/**
 * Unit tests for the resume template library: src/lib/resume/templates.ts.
 *
 * Templates are pure design configs: they must never touch resume content.
 */
import { describe, it, expect } from "vitest";
import {
  applyTemplateDesign,
  getTemplate,
  RESUME_TEMPLATES,
} from "@/lib/resume/templates";
import {
  resumeDocumentSchema,
  type ResumeDocument,
} from "@/types/resume";

const EXPECTED_IDS = [
  "classic-ats",
  "modern-ats",
  "entry-level-it",
  "software-developer",
  "it-support",
  "data-analyst",
  "qa-engineer",
  "fresh-graduate",
  "minimalist-pro",
  "corporate-pro",
  "career-shifter",
  "experienced-tech",
];

function sampleDoc(): ResumeDocument {
  return resumeDocumentSchema.parse({
    contact: {
      fullName: "Juan Dela Cruz",
      headline: "Aspiring IT Support Specialist",
      email: "juan@example.com",
      phone: "+63 917 555 0123",
      location: "Manila",
      links: [{ id: "lnk_1", label: "GitHub", url: "https://github.com/juandc" }],
    },
    meta: {
      templateId: "classic-ats",
      showPhoto: true,
      photo: "data:image/png;base64,AAAA",
    },
    sections: [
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
            bullets: ["Set up 30 laptops for new hires"],
          },
        ],
      },
    ],
  });
}

describe("RESUME_TEMPLATES", () => {
  it("contains exactly 12 templates", () => {
    expect(RESUME_TEMPLATES).toHaveLength(12);
  });

  it("has exactly the documented set of ids, all unique", () => {
    const ids = RESUME_TEMPLATES.map((t) => t.id);
    expect([...ids].sort()).toEqual([...EXPECTED_IDS].sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every template has a non-empty description, atsNote and suitableFor list", () => {
    for (const t of RESUME_TEMPLATES) {
      expect(t.description.trim().length, `${t.id} description`).toBeGreaterThan(0);
      expect(t.atsNote.trim().length, `${t.id} atsNote`).toBeGreaterThan(0);
      expect(t.suitableFor.length, `${t.id} suitableFor`).toBeGreaterThan(0);
      for (const s of t.suitableFor) {
        expect(s.trim().length, `${t.id} suitableFor entry`).toBeGreaterThan(0);
      }
    }
  });

  it("every template has valid default colors and a suggested order", () => {
    for (const t of RESUME_TEMPLATES) {
      expect(t.defaultColors.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.defaultColors.text).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.defaultColors.muted).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(t.suggestedOrder.length).toBeGreaterThan(0);
    }
  });

  it("the default 'classic-ats' template is single-column and ATS-friendly", () => {
    const classic = getTemplate("classic-ats");
    expect(classic.columns).toBe(1);
    expect(classic.layout).toBe("single");
    expect(classic.atsFriendly).toBe(true);
  });
});

describe("getTemplate", () => {
  it("finds templates by id", () => {
    expect(getTemplate("modern-ats").id).toBe("modern-ats");
    expect(getTemplate("corporate-pro").id).toBe("corporate-pro");
  });

  it("falls back to the first template for unknown ids", () => {
    const fallback = getTemplate("does-not-exist");
    expect(fallback.id).toBe(RESUME_TEMPLATES[0].id);
    expect(fallback.id).toBe("classic-ats");
    expect(getTemplate("").id).toBe("classic-ats");
  });
});

describe("applyTemplateDesign", () => {
  it("changes only meta (templateId, colors, font, showPhoto) and never content", () => {
    const doc = sampleDoc();
    const contactBefore = doc.contact;
    const sectionsBefore = doc.sections;

    const result = applyTemplateDesign(doc, "modern-ats");

    expect(result.contact).toEqual(contactBefore);
    expect(result.sections).toEqual(sectionsBefore);
    expect(result.meta.templateId).toBe("modern-ats");
    expect(result.meta.colors).toEqual(
      getTemplate("modern-ats").defaultColors
    );
    expect(result.meta.typography.fontFamily).toBe(
      getTemplate("modern-ats").defaultFont
    );
  });

  it("keeps typography size/line-height and page setup untouched", () => {
    const doc = sampleDoc();
    const result = applyTemplateDesign(doc, "minimalist-pro");
    expect(result.meta.typography.bodySize).toBe(doc.meta.typography.bodySize);
    expect(result.meta.typography.headingSize).toBe(doc.meta.typography.headingSize);
    expect(result.meta.typography.lineHeight).toBe(doc.meta.typography.lineHeight);
    expect(result.meta.page).toEqual(doc.meta.page);
  });

  it("keeps the photo on every template (all templates have a photo slot)", () => {
    const doc = sampleDoc();
    expect(doc.meta.showPhoto).toBe(true);
    for (const t of RESUME_TEMPLATES) {
      const result = applyTemplateDesign(doc, t.id);
      expect(result.meta.showPhoto, `photo kept on ${t.id}`).toBe(true);
    }
    const classic = applyTemplateDesign(doc, "classic-ats");
    expect(classic.meta.showPhoto).toBe(true);
    expect(classic.meta.templateId).toBe("classic-ats");
  });

  it("keeps the photo for templates whose layout has a photo slot", () => {
    const doc = sampleDoc();
    const result = applyTemplateDesign(doc, "corporate-pro");
    expect(result.meta.showPhoto).toBe(true);
    expect(result.meta.templateId).toBe("corporate-pro");
    expect(result.meta.typography.fontFamily).toBe("georgia");
  });

  it("falls back to the default template design for unknown ids", () => {
    const doc = sampleDoc();
    const result = applyTemplateDesign(doc, "nope");
    expect(result.meta.templateId).toBe("classic-ats");
    expect(result.meta.colors).toEqual(getTemplate("classic-ats").defaultColors);
    expect(result.contact).toEqual(doc.contact);
    expect(result.sections).toEqual(doc.sections);
  });
});
