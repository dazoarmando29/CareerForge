import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessmentAttempt, technicalAssessment } from "@/db/schema";
import { getBank } from "@/lib/assessments/banks";
import { gradeAttempt } from "@/lib/assessments/grading";
import { TRACKS } from "@/types/assessment";

// Attempts always read the live question banks and write to SQLite.
export const dynamic = "force-dynamic";

/** Zod issues flattened to a single readable message for `{ error: string }`. */
function zodErrorMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.join(".") || "body";
      return `${field}: ${issue.message}`;
    })
    .join("; ");
}

/** POST body (spec §13): chosen option index per question, null when skipped. */
const attemptInputSchema = z.object({
  track: z.enum(TRACKS),
  answers: z.record(z.union([z.number().int().min(0), z.null()])).default({}),
});

/**
 * POST /api/assessments/attempt — grade a finished attempt and persist it.
 *
 * Grading is deterministic (`gradeAttempt`, objective keys only — no AI).
 * The response carries explanations and correct answers; those are the ONLY
 * place answer keys leave the server, and only after submission.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = attemptInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  const bank = getBank(parsed.data.track);

  // Boundary check: every known question's index must fit its option list.
  const questionsById = new Map(bank.questions.map((question) => [question.id, question]));
  for (const [questionId, selectedIndex] of Object.entries(parsed.data.answers)) {
    const question = questionsById.get(questionId);
    if (!question) continue; // unknown ids are ignored by the grader
    if (selectedIndex !== null && (selectedIndex < 0 || selectedIndex >= question.options.length)) {
      return NextResponse.json({ error: `answers.${questionId}: index out of range` }, { status: 400 });
    }
  }

  try {
    const graded = gradeAttempt(bank, parsed.data.answers);

    // Upsert the builtin assessment row for this track so the
    // assessmentAttempt.assessmentId FK is satisfied (schema: technicalAssessment).
    let [assessment] = await db
      .select()
      .from(technicalAssessment)
      .where(eq(technicalAssessment.track, parsed.data.track))
      .limit(1);
    if (assessment) {
      if (assessment.title !== bank.title || assessment.description !== bank.description) {
        [assessment] = await db
          .update(technicalAssessment)
          .set({ title: bank.title, description: bank.description, updatedAt: Date.now() })
          .where(eq(technicalAssessment.id, assessment.id))
          .returning();
      }
    } else {
      [assessment] = await db
        .insert(technicalAssessment)
        .values({
          track: parsed.data.track,
          title: bank.title,
          description: bank.description,
          builtin: true,
        })
        .returning();
    }

    // The full AttemptResult (graded answers + revisionItems) is stored as the
    // JSON `answers` payload — the revision bank is rebuilt from it later.
    const [attempt] = await db
      .insert(assessmentAttempt)
      .values({
        assessmentId: assessment.id,
        score: graded.correctCount,
        maxScore: graded.totalQuestions,
        answers: JSON.stringify(graded),
        completedAt: Date.now(),
      })
      .returning();

    return NextResponse.json({ result: graded, attemptId: attempt.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
