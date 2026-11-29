import { NextRequest, NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  interviewAnswer,
  interviewFeedback,
  interviewQuestion,
  interviewSession,
} from "@/db/schema";
import { scoreAnswer, summarizeSession } from "@/lib/interview/feedback";
import type { BankQuestion } from "@/types/interview";

export const runtime = "nodejs";

/**
 * Complete a mock interview: score every saved answer, build the session
 * report (strongest/weakest answers, study topics, priority practice) and
 * persist it. Deterministic content scoring only — no fabricated feedback.
 */
export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const sessionId = Number(params.id);
  if (!Number.isFinite(sessionId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const [session] = await db.select().from(interviewSession).where(eq(interviewSession.id, sessionId)).limit(1);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const questions = await db
      .select()
      .from(interviewQuestion)
      .where(eq(interviewQuestion.sessionId, sessionId))
      .orderBy(asc(interviewQuestion.orderIndex), asc(interviewQuestion.id));
    const answers = await db.select().from(interviewAnswer).where(eq(interviewAnswer.sessionId, sessionId));

    const answerByQuestion = new Map(answers.map((a) => [a.questionId, a]));
    const feedbackList = questions
      .filter((q) => answerByQuestion.has(q.id))
      .map((q) => {
        const bankQuestion: BankQuestion = {
          id: `session_${q.id}`,
          interviewType: session.interviewType as BankQuestion["interviewType"],
          category: q.category,
          questionText: q.questionText,
          whyAsked: q.whyAsked ?? "",
          evaluating: q.evaluating ?? "",
          answerStructure: q.answerStructure ?? "",
          commonMistakes: [],
          difficulty: (q.difficulty as BankQuestion["difficulty"]) ?? "standard",
          followUps: [],
        };
        return scoreAnswer(bankQuestion, answerByQuestion.get(q.id)!.userAnswer);
      });

    const report = summarizeSession(feedbackList);

    // Persist (replace any previous report for this session).
    await db.delete(interviewFeedback).where(eq(interviewFeedback.sessionId, sessionId));
    const [saved] = await db
      .insert(interviewFeedback)
      .values({
        sessionId,
        overallScore: report.overallScore,
        scores: JSON.stringify(report.scores),
        strongest: JSON.stringify(report.strongest),
        weakest: JSON.stringify(report.weakest),
        recommendations: JSON.stringify([...report.studyTopics, ...report.priorityPractice]),
        engine: "deterministic",
      })
      .returning();

    await db
      .update(interviewSession)
      .set({ status: "completed", endedAt: Date.now(), updatedAt: Date.now() })
      .where(eq(interviewSession.id, sessionId));

    return NextResponse.json({
      feedback: {
        id: saved.id,
        ...report,
        answers: feedbackList,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Could not complete session: ${message}` }, { status: 500 });
  }
}
