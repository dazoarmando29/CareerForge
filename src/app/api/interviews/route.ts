import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { interviewQuestion, interviewSession } from "@/db/schema";
import { INTERVIEW_TYPES, type InterviewType } from "@/types/interview";
import { questionsForType } from "@/lib/interview/question-bank";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/**
 * Mock interview sessions (PROJECT_SPEC §12).
 * POST creates a session and materializes question-pack rows so transcripts
 * survive bank updates; GET lists past sessions.
 */

const createSchema = z.object({
  interviewType: z.enum(INTERVIEW_TYPES),
  difficulty: z.enum(["coaching", "standard", "strict"]).default("standard"),
  companyId: z.number().nullable().optional(),
  jobPostingId: z.number().nullable().optional(),
  /** Optional single custom question (practice from the question packs page). */
  customQuestion: z.string().max(1000).optional(),
});

export async function GET() {
  try {
    const sessions = await db.select().from(interviewSession).orderBy(desc(interviewSession.createdAt));
    return NextResponse.json({
      sessions: sessions.map((s) => ({
        id: s.id,
        interviewType: s.interviewType,
        mode: s.mode,
        difficulty: s.difficulty,
        status: s.status,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
      })),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = createSchema.parse(body);

    const [session] = await db
      .insert(interviewSession)
      .values({
        interviewType: input.interviewType,
        difficulty: input.difficulty,
        companyId: input.companyId ?? null,
        jobPostingId: input.jobPostingId ?? null,
        status: "in-progress",
      })
      .returning();

    const pack = input.customQuestion
      ? []
      : questionsForType(input.interviewType as InterviewType, 8);

    const rows = [
      ...pack.map((question, index) => ({
        sessionId: session.id,
        category: question.category,
        questionText: question.questionText,
        source: "bank" as const,
        whyAsked: question.whyAsked,
        evaluating: question.evaluating,
        answerStructure: question.answerStructure,
        difficulty: question.difficulty,
        orderIndex: index,
      })),
      ...(input.customQuestion
        ? [{
            sessionId: session.id,
            category: "custom",
            questionText: input.customQuestion,
            source: "bank" as const,
            whyAsked: "Custom practice question.",
            evaluating: "Your own target area.",
            answerStructure: "Structure your answer in 3–5 sentences.",
            difficulty: "standard",
            orderIndex: 0,
          }]
        : []),
    ];

    if (rows.length > 0) await db.insert(interviewQuestion).values(rows);

    return NextResponse.json({ sessionId: session.id, questionCount: rows.length }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Could not start session: ${message}` }, { status: 400 });
  }
}

/** DELETE removes a session and its questions/answers (cascades). */
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(interviewQuestion).where(eq(interviewQuestion.sessionId, id));
  const deleted = await db.delete(interviewSession).where(eq(interviewSession.id, id)).returning();
  if (deleted.length === 0) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
