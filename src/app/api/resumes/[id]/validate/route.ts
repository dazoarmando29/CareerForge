import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";
import { validateExport } from "@/lib/resume/exportValidation";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/** Export pre-flight validation (spec §8): warnings shown before download. */
export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const [row] = await db.select().from(resume).where(eq(resume.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });
  const doc = parseResumeDocument(row.document);
  return NextResponse.json({ warnings: validateExport(doc) });
}
