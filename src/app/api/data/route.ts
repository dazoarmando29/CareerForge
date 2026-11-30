import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import * as t from "@/db/schema";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";

/**
 * Data backup / restore / deletion (PROJECT_SPEC §27, §29):
 * - GET  /api/data?mode=export : full JSON backup of ALL user content.
 * - POST /api/data  { action: "import" | "delete" }.
 * Rows are exported as-is and restored WITH their original ids so every
 * relationship (sessions → questions → answers, roadmaps → tasks, …) survives
 * the round trip. AI cache/usage logs and built-in catalogs are excluded —
 * they are not user content.
 */

const BACKUP_VERSION = 2;

/** Every user-content table, in deletion/insertion order (parents first). */
const TABLES: Array<{ key: string; table: any }> = [
  { key: "userSettings", table: t.userSettings },
  { key: "userProfiles", table: t.userProfile },
  { key: "careerGoals", table: t.careerGoal },
  { key: "skills", table: t.skill },
  { key: "skillAssessments", table: t.skillAssessment },
  { key: "resumes", table: t.resume },
  { key: "resumeVersions", table: t.resumeVersion },
  { key: "resumeAnalyses", table: t.resumeAnalysis },
  { key: "companies", table: t.company },
  { key: "companyResearch", table: t.companyResearch },
  { key: "researchSources", table: t.researchSource },
  { key: "jobPostings", table: t.jobPosting },
  { key: "jobMatches", table: t.jobMatch },
  { key: "jobApplications", table: t.jobApplication },
  { key: "interviews", table: t.interview },
  { key: "interviewSessions", table: t.interviewSession },
  { key: "interviewQuestions", table: t.interviewQuestion },
  { key: "interviewAnswers", table: t.interviewAnswer },
  { key: "interviewFeedbacks", table: t.interviewFeedback },
  { key: "technicalAssessments", table: t.technicalAssessment },
  { key: "assessmentAttempts", table: t.assessmentAttempt },
  { key: "codingChallenges", table: t.codingChallenge },
  { key: "codingSubmissions", table: t.codingSubmission },
  { key: "learningRoadmaps", table: t.learningRoadmap },
  { key: "learningTasks", table: t.learningTask },
  { key: "flashcards", table: t.flashcard },
  { key: "portfolioProjects", table: t.portfolioProject },
  { key: "generatedDocuments", table: t.generatedDocument },
  { key: "reminders", table: t.reminder },
];

/** Deletion order: children first (reverse of insertion order). */
const DELETE_ORDER = [...TABLES].reverse();

async function collectBackup() {
  const data: Record<string, unknown[]> = {};
  for (const { key, table } of TABLES) {
    data[key] = await db.select().from(table);
  }
  return {
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    note: "CareerForge AI full backup — restore replaces ALL local data with this content.",
    ...data,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("mode") !== "export") {
    return NextResponse.json({ error: "Use ?mode=export for a backup download." }, { status: 400 });
  }
  try {
    const backup = await collectBackup();
    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="careerforge_backup_${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

const importSchema = z.object({
  action: z.literal("import"),
  backup: z
    .object({
      backupVersion: z.number(),
    })
    .passthrough(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "delete") {
      // Complete data deletion (spec §29), children first.
      for (const { table } of DELETE_ORDER) {
        await db.delete(table);
      }
      return NextResponse.json({
        deleted: true,
        message: "All personal data has been permanently deleted.",
      });
    }

    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid backup payload: " + parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }
    const backup = parsed.data.backup as Record<string, unknown[]>;

    // Restore: replace current data with the backup content (single-user app).
    // Rows keep their original ids so FK relationships survive intact.
    for (const { table } of DELETE_ORDER) {
      await db.delete(table);
    }

    const counts: Record<string, number> = {};
    for (const { key, table } of TABLES) {
      const rows = Array.isArray(backup[key]) ? (backup[key] as Record<string, unknown>[]) : [];
      counts[key] = rows.length;
      // Insert in chunks to stay well under SQLite parameter limits.
      for (let i = 0; i < rows.length; i += 50) {
        const chunk = rows.slice(i, i + 50).map((row) => {
          const { ...values } = row;
          return values;
        });
        if (chunk.length > 0) {
          await db.insert(table).values(chunk as never);
        }
      }
    }

    return NextResponse.json({
      restored: true,
      message: `Backup restored (v${backup.backupVersion}): ${counts.resumes ?? 0} resume(s), ${
        counts.jobApplications ?? 0
      } application(s), ${counts.flashcards ?? 0} flashcard(s), ${counts.interviewSessions ?? 0} interview session(s).`,
      counts,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
