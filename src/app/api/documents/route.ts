import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { generatedDocument, type GeneratedDocumentRow } from "@/db/schema";

// Saved documents must always reflect the live database (never build-time cached).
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

const documentInputSchema = z.object({
  type: z.string().max(80).refine((s) => s.trim().length > 0, { message: "must not be blank" }),
  title: z.string().max(300).refine((s) => s.trim().length > 0, { message: "must not be blank" }),
  content: z.string().max(60_000).refine((s) => s.trim().length > 0, { message: "must not be blank" }),
  metadata: z.record(z.unknown()).default({}),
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

/**
 * GET /api/documents — list saved career documents (newest first).
 * Query params:
 *   ?type=<DocumentKind>  filter by document type
 */
export async function GET(req: NextRequest) {
  try {
    const type = new URL(req.url).searchParams.get("type");
    const rows = await db
      .select()
      .from(generatedDocument)
      .where(type ? eq(generatedDocument.type, type) : undefined)
      .orderBy(desc(generatedDocument.updatedAt), desc(generatedDocument.id));
    return NextResponse.json({ documents: rows.map(toDto) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * POST /api/documents — save a reviewed document to the library.
 * The generator output (subject, missing evidence, editing tips, context) is
 * preserved in `metadata`; `content` is the editable body. Nothing is ever
 * sent anywhere — saving is purely local storage (spec §23 rule).
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = documentInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const input = parsed.data;
    const [row] = await db
      .insert(generatedDocument)
      .values({
        type: input.type.trim(),
        title: input.title.trim(),
        content: input.content,
        metadata: JSON.stringify(input.metadata),
      })
      .returning();
    return NextResponse.json({ document: toDto(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
