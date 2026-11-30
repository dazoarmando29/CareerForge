import { NextRequest, NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { emptyResumeDocument } from "@/types/resume";
import { toResumeDto } from "@/lib/resume/dto";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(resume)
      .where(isNull(resume.archivedAt))
      .orderBy(desc(resume.updatedAt));
    return NextResponse.json({ resumes: rows.map(toResumeDto) });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const templateId = typeof body.templateId === "string" ? body.templateId : "classic-ats";
    const doc = emptyResumeDocument();
    doc.meta.templateId = templateId;
    const [row] = await db
      .insert(resume)
      .values({
        title: typeof body.title === "string" && body.title ? body.title : "Untitled Resume",
        targetRole: typeof body.targetRole === "string" ? body.targetRole : null,
        document: JSON.stringify(doc),
        isPrimary: false,
        importedFrom: "blank",
      })
      .returning();
    return NextResponse.json({ resume: toResumeDto(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
