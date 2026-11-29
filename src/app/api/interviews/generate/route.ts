import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runAiJob, AiJobError } from "@/lib/ai/runner";
import { SYSTEM_GUARDRAILS, wrapUntrusted } from "@/lib/ai/prompts";

export const runtime = "nodejs";
export const maxDuration = 90;

const generateSchema = z.object({
  companyName: z.string().max(200).optional(),
  roleName: z.string().max(200).optional(),
  jobDescription: z.string().max(20_000).optional(),
  count: z.number().int().min(3).max(12).default(8),
});

const questionsSchema = z.object({
  questions: z
    .array(
      z.object({
        questionText: z.string(),
        whyAsked: z.string().default(""),
        evaluating: z.string().default(""),
        answerStructure: z.string().default(""),
      })
    )
    .default([]),
  disclaimer: z.string().default(""),
});

/**
 * AI-generated, company/role-specific practice questions (spec §11).
 * Clearly labeled as AI-generated practice material — NEVER the exact questions
 * a company will ask. Requires a configured provider; explicit errors otherwise.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = generateSchema.parse(body);

    const prompt = {
      system: `${SYSTEM_GUARDRAILS}\nYou generate INTERVIEW PRACTICE questions for a job seeker in the Philippines.`,
      user: [
        `Generate ${input.count} interview practice questions for this candidate context.`,
        input.companyName ? `Target company: ${input.companyName}` : "",
        input.roleName ? `Target role: ${input.roleName}` : "",
        "",
        "Rules:",
        "- These are PRACTICE questions, not the company's actual questions. Include that in 'disclaimer'.",
        "- Mix behavioral and role-specific questions appropriate for an entry-level applicant.",
        "- For each question include: whyAsked (why interviewers ask it), evaluating (what they assess), answerStructure (a short recommended structure).",
        "- Do not reference non-public information about the company.",
        "- Return JSON: {'questions': [{'questionText': string, 'whyAsked': string, 'evaluating': string, 'answerStructure': string}], 'disclaimer': string}",
        "",
        input.jobDescription ? wrapUntrusted("JOB_DESCRIPTION", input.jobDescription) : "",
      ]
        .filter(Boolean)
        .join("\n"),
    };

    const result = await runAiJob({
      feature: "interview-question-generation",
      system: prompt.system,
      user: prompt.user,
      schema: questionsSchema,
      transmitsPersonalData: false,
      useCache: true,
      cacheTtlMs: 24 * 60 * 60 * 1000,
    });

    return NextResponse.json({
      questions: result.data.questions,
      disclaimer:
        result.data.disclaimer ||
        "These are AI-generated practice questions, not the exact questions this company will ask.",
      model: result.model,
    });
  } catch (err) {
    if (err instanceof AiJobError) {
      const status =
        err.code === "no-provider" ? 503 : err.code === "consent-required" ? 403 : err.code === "budget-exceeded" ? 402 : 502;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Generation failed: ${message}` }, { status: 400 });
  }
}
