/** Resume analysis report model shared by the deterministic engine and AI pass. */
import { z } from "zod";

export const severitySchema = z.enum(["critical", "recommended", "optional"]);
export type Severity = z.infer<typeof severitySchema>;

export const issueSchema = z.object({
  id: z.string(),
  category: z.string(), // e.g. "ATS Compatibility", "Measurable Achievements"
  severity: severitySchema,
  message: z.string(),
  /** Where the issue lives, e.g. "Work Experience > bullet 2" (null = whole document). */
  location: z.string().nullable().default(null),
  /** Concrete fix the user can apply. */
  recommendation: z.string(),
  /** Optional before/after example built from the user's own text (never fabricated). */
  before: z.string().nullable().default(null),
  after: z.string().nullable().default(null),
  source: z.enum(["deterministic", "ai"]).default("deterministic"),
});
export type AnalysisIssue = z.infer<typeof issueSchema>;

export const categoryScoreSchema = z.object({
  key: z.string(), // ats | formatting | grammar | tone | keywords | achievements | ...
  label: z.string(),
  score: z.number().min(0).max(100),
  explanation: z.string(),
  weight: z.number().min(0).max(1).default(1),
});
export type CategoryScore = z.infer<typeof categoryScoreSchema>;

export const resumeAnalysisReportSchema = z.object({
  overallScore: z.number().min(0).max(100),
  categories: z.array(categoryScoreSchema),
  issues: z.array(issueSchema),
  /** Present when a job description was included for keyword alignment. */
  keywordAlignment: z
    .object({
      matched: z.array(z.string()),
      missing: z.array(z.string()),
      coverage: z.number().min(0).max(100),
    })
    .nullable()
    .default(null),
  summary: z.string(),
  engine: z.enum(["deterministic", "deterministic+ai", "ai"]),
});
export type ResumeAnalysisReport = z.infer<typeof resumeAnalysisReportSchema>;
