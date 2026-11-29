import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { jobApplication } from "@/db/schema";
import { parseJsonArray } from "@/lib/utils";
import { jobApplicationInputSchema } from "@/types/job";

// Tracker data must always reflect the live database (never build-time cached).
export const dynamic = "force-dynamic";

/** Rows store `labels` as JSON text; the API returns them as a parsed array. */
function withParsedLabels<T extends { labels: string }>(row: T) {
  return { ...row, labels: parseJsonArray<string>(row.labels, []) };
}

/** Zod issues flattened to a single readable message for `{ error: string }`. */
function zodErrorMessage(error: { issues: Array<{ path: (string | number)[]; message: string }> }): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.join(".") || "body";
      return `${field}: ${issue.message}`;
    })
    .join("; ");
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** GET /api/applications/[id] — single application. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const [row] = await db.select().from(jobApplication).where(eq(jobApplication.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "Application not found" }, { status: 404 });
    return NextResponse.json({ application: withParsedLabels(row) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * PATCH /api/applications/[id] — partial update.
 * The body is validated with jobApplicationInputSchema.partial(); only fields
 * present in the body are written. Dates stay unix ms integers (or null).
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = jobApplicationInputSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const values: Record<string, unknown> = { updatedAt: Date.now() };
    for (const [key, value] of Object.entries(parsed.data)) {
      if (value === undefined) continue;
      // `labels` is a JSON array of tag strings stored as text.
      values[key] = key === "labels" ? JSON.stringify(value) : value;
    }

    const [row] = await db
      .update(jobApplication)
      .set(values)
      .where(eq(jobApplication.id, id))
      .returning();
    if (!row) return NextResponse.json({ error: "Application not found" }, { status: 404 });
    return NextResponse.json({ application: withParsedLabels(row) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** DELETE /api/applications/[id] — hard delete (no soft-delete recovery). */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const deleted = await db.delete(jobApplication).where(eq(jobApplication.id, id)).returning();
    if (deleted.length === 0) return NextResponse.json({ error: "Application not found" }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
