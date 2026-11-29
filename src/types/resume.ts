/**
 * Resume document model (Zod-validated). This JSON document is the canonical
 * resume content stored in `resume.document` / `resumeVersion.document`.
 * Templates are pure design configs applied on top of this content, so switching
 * templates or exporting never mutates it.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// Meta / design settings
// ---------------------------------------------------------------------------

export const typographySchema = z.object({
  fontFamily: z.enum(["inter", "georgia", "garamond", "helvetica", "lato", "merriweather"]),
  bodySize: z.number().min(8).max(14), // pt
  headingSize: z.number().min(10).max(22), // pt
  lineHeight: z.number().min(1).max(2.2),
});

export const pageSetupSchema = z.object({
  size: z.enum(["A4", "LETTER"]),
  marginMm: z.number().min(8).max(30),
});

export const colorsSchema = z.object({
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Hex colour required"),
  text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  muted: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export const resumeMetaSchema = z.object({
  templateId: z.string().default("classic-ats"),
  typography: typographySchema.default({
    fontFamily: "inter",
    bodySize: 10.5,
    headingSize: 13,
    lineHeight: 1.35,
  }),
  page: pageSetupSchema.default({ size: "A4", marginMm: 16 }),
  colors: colorsSchema.default({ primary: "#1e3a5f", text: "#1f2937", muted: "#6b7280" }),
  /** Optional photo as a data URL. Photos are off by default (ATS/international). */
  photo: z.string().nullable().default(null),
  showPhoto: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Contact block
// ---------------------------------------------------------------------------

export const linkItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  url: z.string(),
});

export const contactSchema = z.object({
  fullName: z.string().default(""),
  headline: z.string().default(""), // e.g. "Aspiring IT Support Specialist"
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  links: z.array(linkItemSchema).default([]),
});

// ---------------------------------------------------------------------------
// Section items
// ---------------------------------------------------------------------------

const withId = { id: z.string() };

export const experienceItemSchema = z.object({
  ...withId,
  role: z.string().default(""),
  company: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  current: z.boolean().default(false),
  bullets: z.array(z.string()).default([]),
});

export const educationItemSchema = z.object({
  ...withId,
  degree: z.string().default(""),
  school: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  details: z.array(z.string()).default([]),
});

export const skillItemSchema = z.object({
  ...withId,
  name: z.string().default(""),
  level: z.string().default(""), // free text: "Intermediate", "Familiar", ...
  category: z.string().default(""), // groups skills in the preview
});

export const projectItemSchema = z.object({
  ...withId,
  title: z.string().default(""),
  description: z.string().default(""),
  tech: z.string().default(""),
  link: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const certificationItemSchema = z.object({
  ...withId,
  name: z.string().default(""),
  issuer: z.string().default(""),
  date: z.string().default(""),
  credentialId: z.string().default(""),
});

export const customItemSchema = z.object({
  ...withId,
  title: z.string().default(""),
  subtitle: z.string().default(""),
  date: z.string().default(""),
  location: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export type ExperienceItem = z.infer<typeof experienceItemSchema>;
export type EducationItem = z.infer<typeof educationItemSchema>;
export type SkillItem = z.infer<typeof skillItemSchema>;
export type ProjectItem = z.infer<typeof projectItemSchema>;
export type CertificationItem = z.infer<typeof certificationItemSchema>;
export type CustomItem = z.infer<typeof customItemSchema>;
export type LinkItem = z.infer<typeof linkItemSchema>;
export type Contact = z.infer<typeof contactSchema>;
export type ResumeMeta = z.infer<typeof resumeMetaSchema>;

// ---------------------------------------------------------------------------
// Sections (discriminated union on `type`)
// ---------------------------------------------------------------------------

const sectionBase = {
  id: z.string(),
  title: z.string(),
  visible: z.boolean().default(true),
};

export const summarySectionSchema = z.object({
  ...sectionBase,
  type: z.literal("summary"),
  text: z.string().default(""),
});

export const experienceSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("experience"),
  items: z.array(experienceItemSchema).default([]),
});

export const educationSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("education"),
  items: z.array(educationItemSchema).default([]),
});

export const skillsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("skills"),
  items: z.array(skillItemSchema).default([]),
});

export const projectsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("projects"),
  items: z.array(projectItemSchema).default([]),
});

export const certificationsSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("certifications"),
  items: z.array(certificationItemSchema).default([]),
});

export const customSectionSchema = z.object({
  ...sectionBase,
  type: z.literal("custom"),
  items: z.array(customItemSchema).default([]),
});

export const sectionSchema = z.discriminatedUnion("type", [
  summarySectionSchema,
  experienceSectionSchema,
  educationSectionSchema,
  skillsSectionSchema,
  projectsSectionSchema,
  certificationsSectionSchema,
  customSectionSchema,
]);

export type SectionType =
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "custom";

export type Section = z.infer<typeof sectionSchema>;
export type SummarySection = z.infer<typeof summarySectionSchema>;
export type ExperienceSection = z.infer<typeof experienceSectionSchema>;
export type EducationSection = z.infer<typeof educationSectionSchema>;
export type SkillsSection = z.infer<typeof skillsSectionSchema>;
export type ProjectsSection = z.infer<typeof projectsSectionSchema>;
export type CertificationsSection = z.infer<typeof certificationsSectionSchema>;
export type CustomSection = z.infer<typeof customSectionSchema>;

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export const resumeDocumentSchema = z.object({
  contact: contactSchema.default({}),
  meta: resumeMetaSchema.default({}),
  sections: z.array(sectionSchema).default([]),
});

export type ResumeDocument = z.infer<typeof resumeDocumentSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let idCounter = 0;
/** Stable-enough unique id for editor items (client and server). */
export function newId(prefix = "it"): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;
}

export function emptySection(type: SectionType, title?: string): Section {
  const defaults: Record<SectionType, string> = {
    summary: "Professional Summary",
    experience: "Work Experience",
    education: "Education",
    skills: "Technical Skills",
    projects: "Projects",
    certifications: "Certifications",
    custom: "Additional Information",
  };
  const base = { id: newId("sec"), title: title ?? defaults[type], visible: true };
  switch (type) {
    case "summary":
      return { ...base, type: "summary", text: "" };
    case "experience":
      return { ...base, type: "experience", items: [experienceItemSchema.parse({ id: newId("exp") })] };
    case "education":
      return { ...base, type: "education", items: [educationItemSchema.parse({ id: newId("edu") })] };
    case "skills":
      return { ...base, type: "skills", items: [skillItemSchema.parse({ id: newId("skl") })] };
    case "projects":
      return { ...base, type: "projects", items: [projectItemSchema.parse({ id: newId("prj") })] };
    case "certifications":
      return {
        ...base,
        type: "certifications",
        items: [certificationItemSchema.parse({ id: newId("crt") })],
      };
    case "custom":
      return { ...base, type: "custom", items: [customItemSchema.parse({ id: newId("cus") })] };
  }
}

/** A blank resume with the standard section skeleton. */
export function emptyResumeDocument(): ResumeDocument {
  return resumeDocumentSchema.parse({
    sections: [
      emptySection("summary"),
      emptySection("experience"),
      emptySection("education"),
      emptySection("skills"),
    ],
  });
}

/** Parse unknown JSON into a ResumeDocument, throwing ZodError on bad data. */
export function parseResumeDocument(json: unknown): ResumeDocument {
  const raw = typeof json === "string" ? JSON.parse(json) : json;
  return resumeDocumentSchema.parse(raw);
}

/** Counts real content for export validation / readiness. */
export function countResumeContent(doc: ResumeDocument): {
  bullets: number;
  items: number;
  words: number;
} {
  let bullets = 0;
  let items = 0;
  let words = 0;
  const addText = (t: string) => {
    words += t.trim().split(/\s+/).filter(Boolean).length;
  };
  addText(doc.contact.fullName);
  addText(doc.contact.headline);
  for (const s of doc.sections) {
    if (!s.visible) continue;
    if (s.type === "summary") {
      addText(s.text);
    } else if (s.type === "skills") {
      items += s.items.length;
      s.items.forEach((i) => addText(`${i.name} ${i.level}`));
    } else {
      items += s.items.length;
      for (const item of s.items) {
        const withBullets = item as { bullets?: string[] };
        if (Array.isArray(withBullets.bullets)) {
          for (const b of withBullets.bullets) {
            addText(b);
            if (b.trim()) bullets += 1;
          }
        }
        const anyItem = item as Record<string, string | string[] | boolean>;
        for (const v of Object.values(anyItem)) {
          if (typeof v === "string") addText(v);
        }
        const details = (item as { details?: string[] }).details;
        if (Array.isArray(details)) details.forEach(addText);
      }
    }
  }
  return { bullets, items, words };
}
