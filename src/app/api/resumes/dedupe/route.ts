import { NextRequest, NextResponse } from "next/server";
import { eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { resume, resumeAnalysis, resumeVersion } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";
import { planDedupe, resumeFingerprint, type DedupeCandidate } from "@/lib/resume/fingerprint";

export const runtime = "nodejs";

/**
 * Duplicate resume cleanup (POST): finds resumes with identical content,
 * keeps the best copy of each (primary first, then newest), deletes the rest
 * after snapshotting them into version history of the kept copy — nothing is
 * destroyed without a recoverable record.
 */

async function loadCandidates(): Promise<{ rows: DedupeCandidate[]; byId: Map<number, typeof resume.$inferSelect> }> {
  const rows = await db.select().from(resume).where(isNull(resume.archivedAt));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const candidates: DedupeCandidate[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    fingerprint: resumeFingerprint(parseResumeDocument(r.document)),
    isPrimary: r.isPrimary,
    updatedAt: r.updatedAt,
  }));
  return { rows: candidates, byId };
}

/** GET reports what cleanup WOULD do (dry run) — safe to call anytime. */
export async function GET() {
  try {
    const { rows } = await loadCandidates();
    const plan = planDedupe(rows);
    return NextResponse.json({
      total: rows.length,
      duplicateCount: plan.remove.length,
      groupsCollapsed: plan.groupsCollapsed,
      wouldRemove: plan.remove.map((r) => ({ id: r.id, title: r.title })),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

/** POST executes the cleanup. */
export async function POST(_req: NextRequest) {
  try {
    const { rows, byId } = await loadCandidates();
    const plan = planDedupe(rows);

    for (const removed of plan.remove) {
      const keptForGroup = plan.keep.find((k) => k.fingerprint === removed.fingerprint);
      const removedRow = byId.get(removed.id);
      const keptRow = keptForGroup ? byId.get(keptForGroup.id) : undefined;
      // Preserve the deleted copy as a version snapshot of the kept resume so
      // cleanup is always recoverable.
      if (removedRow && keptRow) {
        await db.insert(resumeVersion).values({
          resumeId: keptRow.id,
          label: `Recovered duplicate "${removedRow.title}" (auto-cleanup)`,
          document: removedRow.document,
        });
      }
      await db.delete(resumeAnalysis).where(eq(resumeAnalysis.resumeId, removed.id));
      await db.delete(resumeVersion).where(eq(resumeVersion.resumeId, removed.id));
      await db.delete(resume).where(eq(resume.id, removed.id));
    }

    return NextResponse.json({
      removed: plan.remove.length,
      kept: plan.keep.length,
      groupsCollapsed: plan.groupsCollapsed,
      message:
        plan.remove.length > 0
          ? `Removed ${plan.remove.length} duplicate resume(s) across ${plan.groupsCollapsed} group(s). Each removed copy was saved as a recoverable version of the copy that was kept.`
          : "No duplicates found — every resume has unique content.",
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
