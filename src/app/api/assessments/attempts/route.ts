import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assessmentAttempt, technicalAssessment } from "@/db/schema";
import type { Track } from "@/types/assessment";

// Attempt history reflects the live database (never build-time cached).
export const dynamic = "force-dynamic";

export interface RevisionItem {
  topic: string;
  prompt: string;
  correctAnswer: string;
  explanation: string;
}

export interface AttemptSummary {
  id: number;
  track: Track;
  score: number;
  maxScore: number;
  completedAt: number | null;
  revisionItems: RevisionItem[];
}

function isRevisionItem(value: unknown): value is RevisionItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.topic === "string" &&
    typeof item.prompt === "string" &&
    typeof item.correctAnswer === "string" &&
    typeof item.explanation === "string"
  );
}

/** Pull the wrong-answer revision items out of the stored AttemptResult JSON. */
function parseRevisionItems(json: string): RevisionItem[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== "object") return [];
    const items = (parsed as { revisionItems?: unknown }).revisionItems;
    if (!Array.isArray(items)) return [];
    return items.filter(isRevisionItem);
  } catch {
    return [];
  }
}

/**
 * GET /api/assessments/attempts — the user's past attempts, newest first,
 * each with the revision items (wrong answers) recorded at grading time.
 */
export async function GET() {
  try {
    const rows = await db
      .select({
        id: assessmentAttempt.id,
        track: technicalAssessment.track,
        score: assessmentAttempt.score,
        maxScore: assessmentAttempt.maxScore,
        completedAt: assessmentAttempt.completedAt,
        answers: assessmentAttempt.answers,
      })
      .from(assessmentAttempt)
      .innerJoin(technicalAssessment, eq(assessmentAttempt.assessmentId, technicalAssessment.id))
      .orderBy(desc(assessmentAttempt.id));

    const attempts: AttemptSummary[] = rows.map((row) => ({
      id: row.id,
      track: row.track as Track,
      score: row.score,
      maxScore: row.maxScore,
      completedAt: row.completedAt,
      revisionItems: parseRevisionItems(row.answers),
    }));

    return NextResponse.json({ attempts });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * DELETE /api/assessments/attempts?id=<id> — remove a single attempt.
 */
export async function DELETE(request: Request) {
  const idParam = new URL(request.url).searchParams.get("id");
  const id = Number(idParam);
  if (!idParam || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }

  try {
    const deleted = await db
      .delete(assessmentAttempt)
      .where(eq(assessmentAttempt.id, id))
      .returning({ id: assessmentAttempt.id });
    if (deleted.length === 0) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
