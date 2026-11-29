import { NextResponse } from "next/server";
import { and, asc, eq, gte, lte, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { reminder } from "@/db/schema";

// Reminder data must always reflect the live database (never build-time cached).
export const dynamic = "force-dynamic";

/** Zod issues flattened to a single readable message for `{ error: string }`. */
function zodErrorMessage(error: { issues: Array<{ path: (string | number)[]; message: string }> }): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.join(".") || "body";
      return `${field}: ${issue.message}`;
    })
    .join("; ");
}

const REMINDER_TYPES = ["interview", "follow-up", "study", "custom"] as const;
const REMINDER_STATUSES = ["pending", "done", "dismissed"] as const;
const RELATED_TYPES = ["application", "interview", "task"] as const;

/** POST body. `dueAt` is a unix-ms timestamp. */
const reminderCreateSchema = z.object({
  type: z.enum(REMINDER_TYPES),
  title: z.string().trim().min(1, "Title is required").max(200),
  dueAt: z.number().int().positive("dueAt must be a unix-ms timestamp"),
  relatedType: z.enum(RELATED_TYPES).nullable().optional(),
  relatedId: z.number().int().positive().nullable().optional(),
  notes: z.string().max(4000).nullable().optional(),
});

/** PATCH body — partial update; at least one field must be present. */
const reminderPatchSchema = z
  .object({
    status: z.enum(REMINDER_STATUSES),
    title: z.string().trim().min(1, "Title is required").max(200),
    dueAt: z.number().int().positive("dueAt must be a unix-ms timestamp"),
    notes: z.string().max(4000).nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one of: status, title, dueAt, notes",
  });

const MS_PER_DAY = 86_400_000;

function parseId(raw: string | null): number | null {
  if (raw === null) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * GET /api/reminders — list reminders, soonest due first.
 * Query params:
 *   ?upcoming=1   only reminders due within the next 7 days (now ≤ dueAt ≤ now + 7d)
 *   ?type=<t>    filter by type (interview | follow-up | study | custom)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const upcoming = searchParams.get("upcoming") === "1";
    const type = searchParams.get("type");

    const conditions: SQL[] = [];
    if (type !== null) {
      if (!(REMINDER_TYPES as readonly string[]).includes(type)) {
        return NextResponse.json(
          { error: `Invalid type "${type}" — expected one of: ${REMINDER_TYPES.join(", ")}` },
          { status: 400 }
        );
      }
      conditions.push(eq(reminder.type, type));
    }
    if (upcoming) {
      const now = Date.now();
      conditions.push(gte(reminder.dueAt, now), lte(reminder.dueAt, now + 7 * MS_PER_DAY));
    }

    const reminders = await db
      .select()
      .from(reminder)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(reminder.dueAt), asc(reminder.id));

    return NextResponse.json({ reminders });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * POST /api/reminders — create a reminder.
 * Body: { type, title, dueAt, relatedType?, relatedId?, notes? }.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = reminderCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const input = parsed.data;
    const [created] = await db
      .insert(reminder)
      .values({
        type: input.type,
        title: input.title,
        dueAt: input.dueAt,
        relatedType: input.relatedType ?? null,
        relatedId: input.relatedId ?? null,
        notes: input.notes ?? null,
      })
      .returning();

    return NextResponse.json({ created: true, reminder: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * PATCH /api/reminders?id=<id> — partial update.
 * Body: any of { status, title, dueAt, notes }. Only fields present are written.
 */
export async function PATCH(request: Request) {
  const id = parseId(new URL(request.url).searchParams.get("id"));
  if (id === null) return NextResponse.json({ error: "Missing or invalid id" }, { status: 400 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = reminderPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const values: Record<string, unknown> = { updatedAt: Date.now() };
    for (const [key, value] of Object.entries(parsed.data)) {
      if (value !== undefined) values[key] = value;
    }

    const [row] = await db.update(reminder).set(values).where(eq(reminder.id, id)).returning();
    if (!row) return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    return NextResponse.json({ reminder: row });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** DELETE /api/reminders?id=<id> — hard delete. */
export async function DELETE(request: Request) {
  const id = parseId(new URL(request.url).searchParams.get("id"));
  if (id === null) return NextResponse.json({ error: "Missing or invalid id" }, { status: 400 });

  try {
    const deleted = await db.delete(reminder).where(eq(reminder.id, id)).returning();
    if (deleted.length === 0) return NextResponse.json({ error: "Reminder not found" }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
