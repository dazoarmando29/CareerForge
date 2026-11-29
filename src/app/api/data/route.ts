import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import {
  jobApplication,
  resume,
  resumeAnalysis,
  resumeVersion,
  userProfile,
  userSettings,
} from "@/db/schema";

export const runtime = "nodejs";

/**
 * Data backup / restore / deletion (spec §27, §29):
 * - GET  /api/data?mode=export : full JSON backup of user data.
 * - POST /api/data  { action: "import" | "delete" }.
 * The backup never includes AI cache or usage logs (not user content).
 */

const BACKUP_VERSION = 1;

async function collectBackup() {
  const [profile] = await db.select().from(userProfile).limit(1);
  const [settings] = await db.select().from(userSettings).limit(1);
  const resumes = await db.select().from(resume);
  const versions = await db.select().from(resumeVersion);
  const analyses = await db.select().from(resumeAnalysis);
  const applications = await db.select().from(jobApplication);
  return {
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    profile: profile ?? null,
    settings: settings ?? null,
    resumes,
    resumeVersions: versions,
    resumeAnalyses: analyses,
    jobApplications: applications,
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
  backup: z.object({
    backupVersion: z.number(),
    profile: z.any().nullable().optional(),
    settings: z.any().nullable().optional(),
    resumes: z.array(z.any()).default([]),
    resumeVersions: z.array(z.any()).default([]),
    resumeAnalyses: z.array(z.any()).default([]),
    jobApplications: z.array(z.any()).default([]),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === "delete") {
      // Complete data deletion (spec §29). Order respects foreign keys.
      await db.delete(resumeAnalysis);
      await db.delete(resumeVersion);
      await db.delete(resume);
      await db.delete(jobApplication);
      await db.delete(userProfile);
      await db.delete(userSettings);
      return NextResponse.json({ deleted: true, message: "All personal data has been permanently deleted." });
    }

    const parsed = importSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid backup payload: " + parsed.error.issues.map((i) => i.message).join("; ") },
        { status: 400 }
      );
    }
    const { backup } = parsed.data;

    // Restore: replace current data with the backup contents (single-user app).
    await db.delete(resumeAnalysis);
    await db.delete(resumeVersion);
    await db.delete(resume);
    await db.delete(jobApplication);
    await db.delete(userProfile);
    await db.delete(userSettings);

    if (backup.profile) {
      const { id: _omitProfileId, ...profileValues } = backup.profile;
      await db.insert(userProfile).values(profileValues);
    }
    if (backup.settings) {
      const { id: _omitSettingsId, ...settingsValues } = backup.settings;
      await db.insert(userSettings).values(settingsValues);
    }

    // Resumes keep their old ids referenced by versions/analyses — remap them.
    const idMap = new Map<number, number>();
    for (const r of backup.resumes as Array<Record<string, unknown>>) {
      const { id: oldId, ...values } = r;
      const [created] = await db.insert(resume).values(values as never).returning();
      idMap.set(Number(oldId), created.id);
    }
    for (const v of backup.resumeVersions as Array<Record<string, unknown>>) {
      const { id: _vid, resumeId, ...values } = v;
      await db.insert(resumeVersion).values({
        ...values,
        resumeId: idMap.get(Number(resumeId)) ?? Number(resumeId),
      } as never);
    }
    for (const a of backup.resumeAnalyses as Array<Record<string, unknown>>) {
      const { id: _aid, resumeId, ...values } = a;
      await db.insert(resumeAnalysis).values({
        ...values,
        resumeId: idMap.get(Number(resumeId)) ?? Number(resumeId),
      } as never);
    }
    for (const app of backup.jobApplications as Array<Record<string, unknown>>) {
      const { id: _appId, ...values } = app;
      await db.insert(jobApplication).values(values as never);
    }

    return NextResponse.json({
      restored: true,
      message: `Backup restored: ${backup.resumes.length} resume(s), ${backup.jobApplications.length} application(s).`,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
