import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { resume, resumeAnalysis } from "@/db/schema";
import { analyzeResume } from "@/lib/resume/analyze";
import { parseResumeDocument } from "@/types/resume";
import { resumeAnalysisReportSchema, type ResumeAnalysisReport } from "@/types/analysis";
import { enrichResumeAnalysis } from "@/lib/ai/jobs";
import { AiJobError } from "@/lib/ai/runner";
import { resumeToPlainText } from "@/lib/resume/exportValidation";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";
export const maxDuration = 90;

const analyzeInputSchema = z.object({
  jobDescription: z.string().max(30_000).nullable().optional(),
  /** Attempt AI enrichment when a provider is configured (requires consent). */
  useAi: z.boolean().optional(),
});

/**
 * Resume analysis: deterministic engine always runs offline; optional AI
 * enrichment adds labeled issues when configured AND consented. The report
 * clearly marks issue sources. Never fabricates results when AI fails.
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  try {
    const body = await req.json().catch(() => ({}));
    const input = analyzeInputSchema.parse(body);

    const [row] = await db.select().from(resume).where(eq(resume.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

    const doc = parseResumeDocument(row.document);
    const report: ResumeAnalysisReport = analyzeResume(doc, {
      jobDescription: input.jobDescription ?? null,
    });

    let aiWarning: string | null = null;
    if (input.useAi) {
      try {
        const aiResult = await enrichResumeAnalysis(
          resumeToPlainText(doc),
          input.jobDescription ?? null
        );
        const aiIssues = aiResult.issues.map((i, idx) => ({
          id: `ai_${idx}_${Date.now()}`,
          category: i.category,
          severity: i.severity,
          message: i.message,
          location: null,
          recommendation: i.recommendation,
          before: i.before,
          after: i.after,
          source: "ai" as const,
        }));
        report.issues = [...report.issues, ...aiIssues];
        report.engine = "deterministic+ai";
        report.summary = `${report.summary}${aiResult.summary ? ` AI notes: ${aiResult.summary}` : ""}`;
      } catch (err) {
        // Deterministic results are still returned — with an explicit notice.
        aiWarning =
          err instanceof AiJobError
            ? `AI enrichment unavailable: ${err.message}`
            : `AI enrichment failed: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const validated = resumeAnalysisReportSchema.parse(report);
    const [saved] = await db
      .insert(resumeAnalysis)
      .values({
        resumeId: id,
        engine: validated.engine,
        overallScore: validated.overallScore,
        categories: JSON.stringify(validated.categories),
        issues: JSON.stringify(validated.issues),
        jobDescriptionText: input.jobDescription?.slice(0, 30_000) ?? null,
      })
      .returning();

    return NextResponse.json({
      analysis: {
        id: saved.id,
        ...validated,
        createdAt: saved.createdAt,
      },
      aiWarning,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Analysis failed: ${message}` }, { status: 400 });
  }
}

/** GET returns the most recent stored analysis. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const rows = await db
    .select()
    .from(resumeAnalysis)
    .where(eq(resumeAnalysis.resumeId, id))
    .orderBy(resumeAnalysis.createdAt);
  const last = rows[rows.length - 1];
  if (!last) return NextResponse.json({ analysis: null });
  return NextResponse.json({
    analysis: {
      id: last.id,
      overallScore: last.overallScore,
      categories: JSON.parse(last.categories),
      issues: JSON.parse(last.issues),
      keywordAlignment: null,
      summary: "",
      engine: last.engine,
      createdAt: last.createdAt,
    },
  });
}
