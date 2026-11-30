/**
 * Phase 1 AI feature jobs built on the runner: resume analysis enrichment and
 * the editor's AI rewrite tools. Every response is Zod-validated; failures
 * surface as explicit errors and callers fall back to deterministic output.
 */
import { z } from "zod";
import { runAiJob, AiJobError } from "./runner";
import { resumeDocumentSchema } from "@/types/resume";
import {
  bulletRewritePrompt,
  resumeAnalysisPrompt,
  summaryImprovePrompt,
  SYSTEM_GUARDRAILS,
  wrapUntrusted,
} from "./prompts";

// ---------------------------------------------------------------------------
// Structured response schemas
// ---------------------------------------------------------------------------

export const aiAnalysisIssueSchema = z.object({
  category: z.string(),
  severity: z.enum(["critical", "recommended", "optional"]),
  message: z.string(),
  recommendation: z.string(),
  before: z.string().nullable().default(null),
  after: z.string().nullable().default(null),
});

export const aiResumeAnalysisSchema = z.object({
  issues: z.array(aiAnalysisIssueSchema).default([]),
  strengths: z.array(z.string()).default([]),
  summary: z.string().default(""),
});

export const aiRewriteSchema = z.object({
  rewritten: z
    .array(
      z.object({
        id: z.number(),
        text: z.string(),
        notes: z.string().default(""),
      })
    )
    .default([]),
});

export const aiSummarySchema = z.object({
  summary: z.string(),
  notes: z.string().default(""),
});

export type AiResumeAnalysis = z.infer<typeof aiResumeAnalysisSchema>;
export type AiRewrite = z.infer<typeof aiRewriteSchema>;
export type AiSummary = z.infer<typeof aiSummarySchema>;

// ---------------------------------------------------------------------------
// AI resume structuring (high-fidelity import; PROJECT_SPEC §5)
// ---------------------------------------------------------------------------

/** The resume document schema doubles as the AI response contract. */
export const aiStructuredResumeSchema = resumeDocumentSchema;

export type AiStructuredResume = z.infer<typeof aiStructuredResumeSchema>;

/**
 * Normalizes model output before strict validation: small models sometimes
 * return section types like "work experience" or "technical skills" instead of
 * the schema's discriminators. Purely a TYPE-COERCION layer — it never invents
 * or alters content.
 */
export function normalizeAiResume(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  const doc = data as Record<string, unknown>;
  const typeFor = (raw: unknown): string => {
    const t = String(raw ?? "").toLowerCase();
    if (/summary|objective|profile|about/.test(t)) return "summary";
    if (/experience|employment|work history/.test(t)) return "experience";
    if (/education|academic/.test(t)) return "education";
    if (/skill|competenc|technolog/.test(t)) return "skills";
    if (/project|portfolio|capstone/.test(t)) return "projects";
    if (/certif|license|training/.test(t)) return "certifications";
    return "custom";
  };
  const pick = (obj: Record<string, unknown>, ...keys: string[]): unknown => {
    for (const k of keys) {
      const v = obj[k];
      if (v !== undefined && v !== null && v !== "") return v;
    }
    return undefined;
  };
  const toBullets = (v: unknown): string[] | undefined => {
    if (Array.isArray(v)) return v.map((x) => String(x)).filter(Boolean);
    if (typeof v === "string" && v.trim()) return [v.trim()];
    return undefined;
  };
  const normalizeItem = (type: string, raw: unknown): Record<string, unknown> => {
    const item = (raw ?? {}) as Record<string, unknown>;
    if (typeof raw === "string") return { name: raw, title: raw }; // flat strings
    switch (type) {
      case "experience":
        return {
          role: pick(item, "role", "position", "jobTitle", "title") ?? "",
          company: pick(item, "company", "organization", "employer", "workplace") ?? "",
          location: pick(item, "location") ?? "",
          startDate: pick(item, "startDate", "start", "from") ?? "",
          endDate: pick(item, "endDate", "end", "to") ?? "",
          current: Boolean(item.current),
          bullets: toBullets(pick(item, "bullets", "points", "achievements", "descriptions", "responsibilities")) ?? [],
        };
      case "education":
        return {
          degree: pick(item, "degree", "qualification", "program", "title") ?? "",
          school: pick(item, "school", "institution", "university", "college", "organization") ?? "",
          location: pick(item, "location") ?? "",
          startDate: pick(item, "startDate", "start", "from") ?? "",
          endDate: pick(item, "endDate", "end", "to") ?? "",
          details: toBullets(pick(item, "details", "notes", "points")) ?? [],
        };
      case "skills":
        return {
          name: pick(item, "name", "skill", "skillName", "title") ?? "",
          level: pick(item, "level", "proficiency") ?? "",
          category: pick(item, "category", "group", "section") ?? "",
        };
      case "projects":
        return {
          title: pick(item, "title", "name") ?? "",
          description: pick(item, "description", "summary") ?? "",
          tech: pick(item, "tech", "stack", "technologies", "tools") ?? "",
          link: pick(item, "link", "url") ?? "",
          bullets: toBullets(pick(item, "bullets", "points", "achievements", "descriptions")) ?? [],
        };
      case "certifications":
        return {
          name: pick(item, "name", "title", "certification") ?? "",
          issuer: pick(item, "issuer", "organization", "provider") ?? "",
          date: pick(item, "date", "issuedAt", "year") ?? "",
          credentialId: pick(item, "credentialId", "badgeId", "credential", "id") ?? "",
        };
      default:
        return {
          title: pick(item, "title", "name") ?? "",
          subtitle: pick(item, "subtitle", "role") ?? "",
          date: pick(item, "date") ?? "",
          location: pick(item, "location") ?? "",
          bullets: toBullets(pick(item, "bullets", "points", "descriptions")) ?? [],
        };
    }
  };
  if (Array.isArray(doc.sections)) {
    doc.sections = (doc.sections as unknown[]).map((s, i) => {
      const section = (s ?? {}) as Record<string, unknown>;
      const type = typeFor(section.type ?? section.title);
      const items = pick(section, "items", "entries", "content", "list", "points");
      return {
        id: typeof section.id === "string" && section.id ? section.id : `s${i + 1}`,
        visible: true,
        type,
        title: String(section.title ?? "Section"),
        ...(type === "summary"
          ? { text: String(pick(section, "text", "content", "summary", "description") ?? "") }
          : { items: Array.isArray(items) ? items.map((it) => normalizeItem(type, it)) : [] }),
      };
    });
  }
  return doc;
}

const normalizedAiResumeSchema = z.preprocess(normalizeAiResume, aiStructuredResumeSchema);

// ---------------------------------------------------------------------------
// Feature jobs
// ---------------------------------------------------------------------------

export async function enrichResumeAnalysis(
  resumeText: string,
  jobDescription: string | null
): Promise<AiResumeAnalysis> {
  const prompt = resumeAnalysisPrompt(resumeText, jobDescription);
  const result = await runAiJob({
    feature: "resume-analysis",
    system: prompt.system,
    user: prompt.user,
    schema: aiResumeAnalysisSchema,
    transmitsPersonalData: true,
    useCache: true,
    cacheTtlMs: 12 * 60 * 60 * 1000,
  });
  return result.data;
}

export async function rewriteBullets(
  bullets: string[],
  instruction: string
): Promise<AiRewrite> {
  const prompt = bulletRewritePrompt(bullets, instruction);
  const result = await runAiJob({
    feature: "resume-rewrite",
    system: prompt.system,
    user: prompt.user,
    schema: aiRewriteSchema,
    transmitsPersonalData: true,
    useCache: false,
  });
  return result.data;
}

export async function improveSummary(
  summaryText: string,
  targetRole: string | null,
  skills: string[]
): Promise<AiSummary> {
  const prompt = summaryImprovePrompt(summaryText, targetRole, skills);
  const result = await runAiJob({
    feature: "resume-rewrite",
    system: prompt.system,
    user: prompt.user,
    schema: aiSummarySchema,
    transmitsPersonalData: true,
    useCache: false,
  });
  return result.data;
}

/**
 * Structure raw resume text into a complete ResumeDocument with maximum
 * fidelity — preserving every detail (skills, categories, dates, bullets).
 * The result is schema-validated before use and the user reviews it in the
 * correction view; nothing is trusted blindly and nothing is invented.
 */
export async function aiStructureResume(rawText: string): Promise<AiStructuredResume> {  const system = `${SYSTEM_GUARDRAILS}
You convert raw resume text into a structured JSON resume with EXACT fidelity.
Preserve ALL content: every skill (with categories when the source groups them), every bullet, every date, every project, certification (including credential/badge IDs in credentialId), and the full contact block (email, phone, location, links).
NEVER invent or drop facts. If a field is missing in the source, leave it empty.
Follow the requested JSON schema EXACTLY.`;

  const user = [
    "Convert this resume text into the JSON structure described below.",
    "",
    "JSON shape (all fields required unless noted):",
    '{"contact":{"fullName":"","headline":"","email":"","phone":"","location":"","links":[{"id":"l1","label":"","url":""}]},"meta":{"templateId":"classic-ats"},"sections":[{"id":"s1","type":"summary","title":"","visible":true,"text":""},{"type":"experience","title":"","visible":true,"items":[{"id":"e1","role":"","company":"","location":"","startDate":"","endDate":"","current":false,"bullets":[]}]},{"type":"education","title":"","visible":true,"items":[{"id":"d1","degree":"","school":"","location":"","startDate":"","endDate":"","details":[]}]},{"type":"skills","title":"","visible":true,"items":[{"id":"k1","name":"","level":"","category":""}]},{"type":"projects","title":"","visible":true,"items":[{"id":"p1","title":"","description":"","tech":"","link":"","bullets":[]}]},{"type":"certifications","title":"","visible":true,"items":[{"id":"c1","name":"","issuer":"","date":"","credentialId":""}]}]}',
    "",
    "- section.type must be one of: summary, experience, education, skills, projects, certifications, custom.",
    "- skills: split lists into individual items; keep the source's grouping as item.category.",
    "- experience/projects: bullets must be COMPLETE sentences (join wrapped lines).",
    "- dates: keep the source's format (e.g. \"Sep 2022\", \"2023\").",
    "",
    wrapUntrusted("RESUME_TEXT", rawText),
  ].join("\n");

  const result = await runAiJob({
    feature: "resume-import-structuring",
    system,
    user,
    schema: normalizedAiResumeSchema,
    transmitsPersonalData: true,
    useCache: false,
    maxTokens: 3000,
  });

  // Richness guard: an AI result that lost content must never replace a good
  // parse — treat it as a failure so the caller falls back to the deterministic
  // parser (which preserves everything).
  const contentItems = result.data.sections.reduce(
    (n, s) => n + (s.type === "summary" ? (s.text.trim() ? 1 : 0) : s.type === "skills" ? s.items.length : s.items.length),
    0
  );
  if (rawText.length > 400 && contentItems < 3) {
    throw new AiJobError(
      "AI returned an incomplete structure — the standard parser preserves more detail.",
      "validation"
    );
  }
  return result.data;
}
