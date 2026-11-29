import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { generatedDocument, type GeneratedDocumentRow } from "@/db/schema";

// Live database access on every request (never build-time cached).
export const dynamic = "force-dynamic";

export interface GeneratedDocumentDto {
  id: number;
  type: string;
  title: string;
  content: string;
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

/** `metadata` is a free-form JSON object (subject line, context, tips, …). */
function parseMetadata(value: string | null): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Malformed JSON — fall back to an empty object rather than crashing a read.
  }
  return {};
}

function toDto(row: GeneratedDocumentRow): GeneratedDocumentDto {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    content: row.content,
    metadata: parseMetadata(row.metadata),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Partial update of the editable fields. Absent fields are left untouched. */
const documentPatchSchema = z.object({
  title: z.string().max(300).refine((s) => s.trim().length > 0, { message: "must not be blank" }).optional(),
  content: z.string().max(60_000).refine((s) => s.trim().length > 0, { message: "must not be blank" }).optional(),
});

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

/** PATCH /api/documents/[id] — edit the title and/or content of a saved document. */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "Invalid document id" }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = documentPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  if (input.title === undefined && input.content === undefined) {
    return NextResponse.json({ error: "Provide title and/or content to update" }, { status: 400 });
  }

  try {
    const updates: Partial<typeof generatedDocument.$inferInsert> = { updatedAt: Date.now() };
    if (input.title !== undefined) updates.title = input.title.trim();
    if (input.content !== undefined) updates.content = input.content;

    const [row] = await db
      .update(generatedDocument)
      .set(updates)
      .where(eq(generatedDocument.id, id))
      .returning();
    if (!row) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    return NextResponse.json({ document: toDto(row) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** DELETE /api/documents/[id] — remove a saved document. */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "Invalid document id" }, { status: 400 });

  try {
    const deleted = await db.delete(generatedDocument).where(eq(generatedDocument.id, id)).returning();
    if (deleted.length === 0) return NextResponse.json({ error: "Document not found" }, { status: 404 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
