import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { resume, resumeVersion } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/** GET lists snapshots; POST creates a snapshot or restores one. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const rows = await db
    .select()
    .from(resumeVersion)
    .where(eq(resumeVersion.resumeId, id))
    .orderBy(desc(resumeVersion.createdAt));
  return NextResponse.json({
    versions: rows.map((r) => ({
      id: r.id,
      label: r.label,
      createdAt: r.createdAt,
    })),
  });
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const body = await req.json();
    const [row] = await db.select().from(resume).where(eq(resume.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

    if (body.action === "restore") {
      const versionId = Number(body.versionId);
      const [version] = await db
        .select()
        .from(resumeVersion)
        .where(and(eq(resumeVersion.id, versionId), eq(resumeVersion.resumeId, id)))
        .limit(1);
      if (!version) return NextResponse.json({ error: "Version not found" }, { status: 404 });

      // Snapshot the CURRENT state first so a restore can itself be undone.
      await db.insert(resumeVersion).values({
        resumeId: id,
        label: "Auto-snapshot before restore",
        document: row.document,
      });

      const doc = parseResumeDocument(version.document);
      const [updated] = await db
        .update(resume)
        .set({ document: JSON.stringify(doc), updatedAt: Date.now() })
        .where(eq(resume.id, id))
        .returning();
      return NextResponse.json({ restored: true, document: doc, versionId: version.id, resume: { id: updated.id } });
    }

    const label =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 120)
        : `Snapshot ${new Date().toLocaleString("en-PH")}`;
    const [created] = await db
      .insert(resumeVersion)
      .values({ resumeId: id, label, document: row.document })
      .returning();
    return NextResponse.json({ version: { id: created.id, label: created.label, createdAt: created.createdAt } }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 400 });
  }
}
