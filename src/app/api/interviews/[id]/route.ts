import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { interviewAnswer, interviewFeedback, interviewQuestion, interviewSession } from "@/db/schema";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/** GET returns a session with its questions, answers, and stored feedback. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const [session] = await db.select().from(interviewSession).where(eq(interviewSession.id, id)).limit(1);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const questions = await db
      .select()
      .from(interviewQuestion)
      .where(eq(interviewQuestion.sessionId, id))
      .orderBy(asc(interviewQuestion.orderIndex), asc(interviewQuestion.id));

    const answers = await db.select().from(interviewAnswer).where(eq(interviewAnswer.sessionId, id));
    const feedbackRows = await db.select().from(interviewFeedback).where(eq(interviewFeedback.sessionId, id));

    return NextResponse.json({
      session: {
        id: session.id,
        interviewType: session.interviewType,
        difficulty: session.difficulty,
        status: session.status,
        startedAt: session.startedAt,
        endedAt: session.endedAt,
      },
      questions: questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        category: q.category,
        source: q.source,
        whyAsked: q.whyAsked,
        evaluating: q.evaluating,
        answerStructure: q.answerStructure,
        difficulty: q.difficulty,
        orderIndex: q.orderIndex,
      })),
      answers: answers.map((a) => ({
        id: a.id,
        questionId: a.questionId,
        userAnswer: a.userAnswer,
        durationSec: a.durationSec,
        createdAt: a.createdAt,
      })),
      feedback: feedbackRows.length > 0
        ? {
            overallScore: feedbackRows[0].overallScore,
            scores: JSON.parse(feedbackRows[0].scores),
            strongest: JSON.parse(feedbackRows[0].strongest),
            weakest: JSON.parse(feedbackRows[0].weakest),
            recommendations: JSON.parse(feedbackRows[0].recommendations),
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

/** DELETE removes the session and all its data (spec §12: deletable transcripts). */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  await db.delete(interviewAnswer).where(eq(interviewAnswer.sessionId, id));
  await db.delete(interviewQuestion).where(eq(interviewQuestion.sessionId, id));
  await db.delete(interviewFeedback).where(eq(interviewFeedback.sessionId, id));
  const deleted = await db.delete(interviewSession).where(eq(interviewSession.id, id)).returning();
  if (deleted.length === 0) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
