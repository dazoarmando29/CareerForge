/**
 * Phase 1 AI feature jobs built on the runner: resume analysis enrichment and
 * the editor's AI rewrite tools. Every response is Zod-validated; failures
 * surface as explicit errors and callers fall back to deterministic output.
 */
import { z } from "zod";
import { runAiJob } from "./runner";
import {
  bulletRewritePrompt,
  resumeAnalysisPrompt,
  summaryImprovePrompt,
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
