/**
 * Resume template library (PROJECT_SPEC §7).
 *
 * Templates are PURE DESIGN CONFIGURATIONS: they never store or modify resume
 * content, so switching templates always preserves everything the user entered.
 * Each config drives three renderers: live preview (React), PDF export (pdfkit),
 * and DOCX export (docx).
 */
import type { ResumeDocument, SectionType } from "@/types/resume";

export type TemplateLayout =
  | "single" // one column
  | "sidebar-left" // narrow left column + main column
  | "sidebar-right" // main column + narrow right column
  | "header-band"; // full-width dark header band + one column

export type HeadingStyle =
  | "rule" // text with bottom rule
  | "caps" // uppercase small tracking
  | "accent-bar" // small filled bar before heading
  | "filled" // filled colour band behind heading
  | "plain" // bold text only
  | "serif"; // elegant serif heading with hairline rule

export interface ResumeTemplateDesign {
  id: string;
  name: string;
  description: string;
  category: "ats" | "modern" | "role-specific" | "minimalist" | "corporate";
  columns: 1 | 2;
  layout: TemplateLayout;
  headingStyle: HeadingStyle;
  atsFriendly: boolean;
  /** Honest note shown in the UI about ATS parseability. */
  atsNote: string;
  suitableFor: string[];
  /** Sections emphasised in bold/first when the layout allows. */
  emphasis: SectionType[];
  /** For two-column layouts: which sections live in the sidebar. */
  sidebarSections: SectionType[];
  photoDefault: boolean; // photo enabled by default for this template?
  photoPosition: "none" | "header-right" | "sidebar-top";
  defaultFont: ResumeDocument["meta"]["typography"]["fontFamily"];
  defaultColors: { primary: string; text: string; muted: string };
  /** Section order hint shown as guidance only (content order is never rewritten). */
  suggestedOrder: SectionType[];
}

export const RESUME_TEMPLATES: ResumeTemplateDesign[] = [
  {
    id: "classic-ats",
    name: "Classic ATS-Friendly",
    description:
      "Clean single-column layout with maximum parseability. The safest default for online applications and Philippine corporate job portals.",
    category: "ats",
    columns: 1,
    layout: "single",
    headingStyle: "rule",
    atsFriendly: true,
    atsNote: "Excellent ATS parseability — single column, standard headings, no tables.",
    suitableFor: ["JobStreet / online applications", "Philippine corporate", "BPO / tech services", "International / remote"],
    emphasis: ["experience"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#1e3a5f", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "experience", "education", "skills", "projects", "certifications"],
  },
  {
    id: "modern-ats",
    name: "Modern ATS-Friendly",
    description:
      "Contemporary single-column design with accent headings and a stronger name header. Still parser-safe while looking current.",
    category: "ats",
    columns: 1,
    layout: "single",
    headingStyle: "accent-bar",
    atsFriendly: true,
    atsNote: "Very good ATS parseability — single column with standard section headings.",
    suitableFor: ["IT companies", "Startups", "International / remote", "Philippine corporate"],
    emphasis: ["summary", "skills"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#3730a3", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "skills", "experience", "projects", "education", "certifications"],
  },
  {
    id: "entry-level-it",
    name: "Entry-Level IT Professional",
    description:
      "Built for applicants with limited work history: highlights education, training, projects, and practical skills above empty job titles.",
    category: "role-specific",
    columns: 1,
    layout: "single",
    headingStyle: "caps",
    atsFriendly: true,
    atsNote: "Excellent ATS parseability — standard single-column structure.",
    suitableFor: ["Fresh graduates", "Career shifters", "Philippine IT companies", "BPO / tech services"],
    emphasis: ["education", "projects", "skills"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#0e7490", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "education", "projects", "skills", "certifications", "experience"],
  },
  {
    id: "software-developer",
    name: "Software Developer",
    description:
      "Two-column layout with a strong skills sidebar and space for project links. Puts technical depth and portfolio work front and centre.",
    category: "role-specific",
    columns: 2,
    layout: "sidebar-left",
    headingStyle: "accent-bar",
    atsFriendly: true,
    atsNote:
      "Good ATS parseability — two columns built with a standard reading order. Very old ATS parsers may prefer a single-column template.",
    suitableFor: ["IT companies", "Startups", "International / remote"],
    emphasis: ["projects", "skills"],
    sidebarSections: ["skills", "certifications", "education"],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#4338ca", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "projects", "experience", "skills", "education", "certifications"],
  },
  {
    id: "it-support",
    name: "IT Support Specialist",
    description:
      "Practical layout for help desk and support roles: tools and troubleshooting skills stay visible next to experience.",
    category: "role-specific",
    columns: 2,
    layout: "sidebar-right",
    headingStyle: "rule",
    atsFriendly: true,
    atsNote: "Good ATS parseability — clear heading structure and reading order.",
    suitableFor: ["BPO / tech services", "Help desk / IT support", "Philippine corporate", "MNC shared services"],
    emphasis: ["skills", "certifications"],
    sidebarSections: ["skills", "certifications"],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "lato",
    defaultColors: { primary: "#0369a1", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "experience", "skills", "certifications", "education"],
  },
  {
    id: "data-analyst",
    name: "Data Analyst",
    description:
      "Structured single-column design that foregrounds tools, analytical projects, and measurable results.",
    category: "role-specific",
    columns: 1,
    layout: "single",
    headingStyle: "filled",
    atsFriendly: true,
    atsNote: "Excellent ATS parseability — single column, no layout tables.",
    suitableFor: ["IT companies", "Shared services", "Startups", "International / remote"],
    emphasis: ["projects", "skills"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#1d4ed8", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "skills", "projects", "experience", "education", "certifications"],
  },
  {
    id: "qa-engineer",
    name: "Software QA Engineer",
    description:
      "Compact two-column layout emphasising testing skills, process knowledge, and documented project work.",
    category: "role-specific",
    columns: 2,
    layout: "sidebar-left",
    headingStyle: "caps",
    atsFriendly: true,
    atsNote: "Good ATS parseability — standard headings; keep bullet text simple for older parsers.",
    suitableFor: ["IT companies", "BPO / tech services", "Startups"],
    emphasis: ["skills", "projects"],
    sidebarSections: ["skills", "certifications", "education"],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#7c3aed", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "skills", "projects", "experience", "education", "certifications"],
  },
  {
    id: "fresh-graduate",
    name: "Fresh Graduate",
    description:
      "Friendly, honest layout for new graduates: education, academic projects, and trainings come first.",
    category: "role-specific",
    columns: 1,
    layout: "single",
    headingStyle: "rule",
    atsFriendly: true,
    atsNote: "Excellent ATS parseability — classic single-column structure.",
    suitableFor: ["Fresh graduate programs", "Philippine corporate", "BPO / tech services", "Startups"],
    emphasis: ["education", "projects"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "lato",
    defaultColors: { primary: "#0f766e", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["education", "projects", "skills", "summary", "experience", "certifications"],
  },
  {
    id: "minimalist-pro",
    name: "Minimalist Professional",
    description:
      "Maximum whitespace, thin rules, quiet typography. Lets the content speak for itself in any industry.",
    category: "minimalist",
    columns: 1,
    layout: "single",
    headingStyle: "plain",
    atsFriendly: true,
    atsNote: "Excellent ATS parseability — minimal styling and standard structure.",
    suitableFor: ["International / remote", "Startups", "Any industry"],
    emphasis: ["summary"],
    sidebarSections: [],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "georgia",
    defaultColors: { primary: "#334155", text: "#1f2937", muted: "#64748b" },
    suggestedOrder: ["summary", "experience", "education", "skills", "projects"],
  },
  {
    id: "corporate-pro",
    name: "Corporate Professional",
    description:
      "Formal serif design with a header band, suited to established Philippine corporations and formal industries.",
    category: "corporate",
    columns: 1,
    layout: "header-band",
    headingStyle: "serif",
    atsFriendly: true,
    atsNote: "Very good ATS parseability — the header band is decorative; text remains linear.",
    suitableFor: ["Philippine corporate", "Banks / shared services", "BPO / tech services", "Government / academe"],
    emphasis: ["experience"],
    sidebarSections: [],
    photoDefault: true,
    photoPosition: "header-right",
    defaultFont: "georgia",
    defaultColors: { primary: "#7f1d1d", text: "#1c1917", muted: "#57534e" },
    suggestedOrder: ["summary", "experience", "education", "certifications", "skills"],
  },
  {
    id: "career-shifter",
    name: "Career Shifter",
    description:
      "Skills-first structure that presents transferable strengths honestly before work history.",
    category: "role-specific",
    columns: 2,
    layout: "sidebar-left",
    headingStyle: "accent-bar",
    atsFriendly: true,
    atsNote: "Good ATS parseability. Skills-first ordering is fine as long as headings stay standard.",
    suitableFor: ["Career shifters", "BPO / tech services", "Philippine corporate", "Startups"],
    emphasis: ["skills", "projects"],
    sidebarSections: ["skills", "certifications"],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#b45309", text: "#1f2937", muted: "#6b7280" },
    suggestedOrder: ["summary", "skills", "projects", "experience", "education", "certifications"],
  },
  {
    id: "experienced-tech",
    name: "Experienced Technology Professional",
    description:
      "Dense, compact layout for 3+ years of experience: certifications, core stack, and achievements stay scannable.",
    category: "modern",
    columns: 2,
    layout: "sidebar-right",
    headingStyle: "filled",
    atsFriendly: true,
    atsNote: "Good ATS parseability — clear structure; test with your target employer's portal when possible.",
    suitableFor: ["IT companies", "MNC / international", "Remote roles", "Startups"],
    emphasis: ["experience", "certifications"],
    sidebarSections: ["skills", "certifications", "education"],
    photoDefault: false,
    photoPosition: "header-right",
    defaultFont: "inter",
    defaultColors: { primary: "#0f172a", text: "#1f2937", muted: "#64748b" },
    suggestedOrder: ["summary", "experience", "skills", "projects", "certifications", "education"],
  },
];

export function getTemplate(id: string): ResumeTemplateDesign {
  return RESUME_TEMPLATES.find((t) => t.id === id) ?? RESUME_TEMPLATES[0];
}

/**
 * Applies a template's design defaults to a document WITHOUT touching content.
 * Content fields (contact, sections, items) are preserved exactly.
 */
export function applyTemplateDesign(
  doc: ResumeDocument,
  templateId: string
): ResumeDocument {
  const t = getTemplate(templateId);
  return {
    ...doc,
    meta: {
      ...doc.meta,
      templateId: t.id,
      colors: { ...t.defaultColors },
      typography: { ...doc.meta.typography, fontFamily: t.defaultFont },
      showPhoto: doc.meta.showPhoto && t.photoPosition !== "none",
    },
  };
}
