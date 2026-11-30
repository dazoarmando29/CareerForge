import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { interviewFeedback, interviewSession } from "@/db/schema";
import { sessionTrend, summarizeHistory, type HistorySession } from "@/lib/interview/history";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";

/**
 * Cross-session performance stats (PROJECT_SPEC §12: "Historical performance
 * comparison"). Every session is included (oldest first, newest last) with its
 * stored overall score, or null when it was never scored. Deterministic math
 * only — the trend/summary never invent conclusions beyond the numbers.
 */
export async function GET() {
  try {
    const rows = await db
      .select({
        id: interviewSession.id,
        startedAt: interviewSession.startedAt,
        overallScore: interviewFeedback.overallScore,
      })
      .from(interviewSession)
      .leftJoin(interviewFeedback, eq(interviewFeedback.sessionId, interviewSession.id))
      .orderBy(asc(interviewSession.startedAt), asc(interviewSession.id));

    // Defensive parsing: only finite numbers count as scores.
    const sessions: HistorySession[] = rows.map((row) => ({
      id: Number(row.id),
      startedAt: Number(row.startedAt),
      overallScore: typeof row.overallScore === "number" && Number.isFinite(row.overallScore) ? row.overallScore : null,
    }));

    return NextResponse.json({
      trend: sessionTrend(sessions),
      summary: summarizeHistory(sessions),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
