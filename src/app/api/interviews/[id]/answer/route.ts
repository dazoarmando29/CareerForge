import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { interviewAnswer, interviewQuestion, interviewSession } from "@/db/schema";
import { scoreAnswer } from "@/lib/interview/feedback";
import type { BankQuestion } from "@/types/interview";

export const runtime = "nodejs";

const answerSchema = z.object({
  questionId: z.number().int(),
  answer: z.string().min(1).max(10_000),
  durationSec: z.number().int().min(0).max(3600).nullable().optional(),
});

/**
 * Submit an answer to a session question.
 * The answer is scored by the deterministic content scorer. In "strict" mode
 * the per-answer feedback is withheld until the session report (like a real
 * interview); in coaching/standard mode the feedback + interviewer follow-up
 * question return immediately. The ideal answer is NEVER shown before the user
 * attempts one (spec §12).
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const sessionId = Number(params.id);
  if (!Number.isFinite(sessionId)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const body = await req.json();
    const input = answerSchema.parse(body);

    const [session] = await db.select().from(interviewSession).where(eq(interviewSession.id, sessionId)).limit(1);
    if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

    const [question] = await db
      .select()
      .from(interviewQuestion)
      .where(and(eq(interviewQuestion.id, input.questionId), eq(interviewQuestion.sessionId, sessionId)))
      .limit(1);
    if (!question) return NextResponse.json({ error: "Question not found in this session" }, { status: 404 });

    const bankQuestion: BankQuestion = {
      id: `session_${question.id}`,
      interviewType: session.interviewType as BankQuestion["interviewType"],
      category: question.category,
      questionText: question.questionText,
      whyAsked: question.whyAsked ?? "",
      evaluating: question.evaluating ?? "",
      answerStructure: question.answerStructure ?? "",
      commonMistakes: [],
      difficulty: (question.difficulty as BankQuestion["difficulty"]) ?? "standard",
      followUps: [],
    };

    const feedback = scoreAnswer(bankQuestion, input.answer);

    const [saved] = await db
      .insert(interviewAnswer)
      .values({
        questionId: input.questionId,
        sessionId,
        userAnswer: input.answer.slice(0, 10_000),
        durationSec: input.durationSec ?? null,
      })
      .returning();

    // Materialize the interviewer's follow-up as the next question (max 1 per
    // question, labeled honestly as an AI/bank follow-up probe).
    let followUpId: number | null = null;
    if (feedback.followUp && session.difficulty !== "coaching") {
      const [followUpRow] = await db
        .insert(interviewQuestion)
        .values({
          sessionId,
          category: "follow-up",
          questionText: feedback.followUp,
          source: "follow-up",
          whyAsked: "Your previous answer left an opening an interviewer would probe.",
          evaluating: "Depth, specificity, and how you handle pressure for more detail.",
          answerStructure: "Answer directly, then add one concrete example.",
          difficulty: "standard",
          orderIndex: 1000 + saved.id,
        })
        .returning();
      followUpId = followUpRow.id;
    }

    const strict = session.difficulty === "strict";
    return NextResponse.json({
      answerId: saved.id,
      followUpQuestionId: followUpId,
      feedback: strict ? null : feedback,
      strictNote: strict
        ? "Strict mode: feedback is withheld until the end of the interview, like the real thing."
        : null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Could not save answer: ${message}` }, { status: 400 });
  }
}
