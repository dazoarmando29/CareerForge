import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { jobApplication } from "@/db/schema";

// Tracker data must always reflect the live database (never build-time cached).
export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * POST /api/applications/[id]/archive — toggle archivedAt.
 * Sets archivedAt to Date.now() when the application is active, or null when it
 * is currently archived (restore).
 */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const [row] = await db.select().from(jobApplication).where(eq(jobApplication.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "Application not found" }, { status: 404 });

    const archivedAt = row.archivedAt ? null : Date.now();
    const [updated] = await db
      .update(jobApplication)
      .set({ archivedAt, updatedAt: Date.now() })
      .where(eq(jobApplication.id, id))
      .returning();

    return NextResponse.json({ application: updated, archived: archivedAt !== null });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
