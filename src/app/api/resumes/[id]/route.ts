import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { resume, resumeAnalysis, resumeVersion } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";
import { toResumeDto } from "@/lib/resume/dto";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const [row] = await db.select().from(resume).where(eq(resume.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  return NextResponse.json({ resume: toResumeDto(row) });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const body = await req.json();
    const values: Record<string, unknown> = { updatedAt: Date.now() };
    if (typeof body.title === "string" && body.title.trim()) values.title = body.title.trim().slice(0, 200);
    if (body.targetRole !== undefined) values.targetRole = body.targetRole || null;
    if (typeof body.isPrimary === "boolean") {
      values.isPrimary = body.isPrimary;
      if (body.isPrimary) {
        // Only one primary resume at a time.
        await db.update(resume).set({ isPrimary: false }).where(eq(resume.isPrimary, true));
      }
    }
    if (body.document !== undefined) {
      // Validate before persisting — bad documents never overwrite good data.
      const doc = parseResumeDocument(body.document);
      values.document = JSON.stringify(doc);
    }
    const [row] = await db.update(resume).set(values).where(eq(resume.id, id)).returning();
    if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    return NextResponse.json({ resume: toResumeDto(row) });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Invalid resume update: ${message}` }, { status: 400 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  // Cascades: versions and analyses are deleted with the resume (schema FKs).
  await db.delete(resumeVersion).where(eq(resumeVersion.resumeId, id));
  await db.delete(resumeAnalysis).where(eq(resumeAnalysis.resumeId, id));
  const deleted = await db.delete(resume).where(eq(resume.id, id)).returning();
  if (deleted.length === 0) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
