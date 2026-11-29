import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { flashcard } from "@/db/schema";

// Answer Bank data must always reflect the live database (never build-time cached).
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

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const flashcardStatusSchema = z.enum(["difficult", "needs-practice", "familiar", "mastered"]);

/** PATCH body: partial update of content, status or bookmark. */
const flashcardPatchSchema = z.object({
  deck: z.string().trim().min(1).max(60).optional(),
  front: z.string().trim().min(1).max(2000).optional(),
  back: z.string().trim().min(1).max(8000).optional(),
  status: flashcardStatusSchema.optional(),
  bookmarked: z.boolean().optional(),
});

/**
 * Deterministic spaced-repetition scheduling (spec §26): each time the user
 * marks practice status the card's interval advances by a fixed amount and the
 * review is due again after that many days.
 */
const STATUS_INTERVAL_DAYS: Record<z.infer<typeof flashcardStatusSchema>, number> = {
  difficult: 1,
  "needs-practice": 2,
  familiar: 5,
  mastered: 14,
};

const MS_PER_DAY = 86_400_000;

/**
 * PATCH /api/flashcards/[id] — partial update.
 * Only fields present in the body are written. When `status` is present the
 * spaced-repetition fields advance deterministically: reviewCount + 1,
 * intervalDays per the status (difficult 1, needs-practice 2, familiar 5,
 * mastered 14) and dueAt = now + intervalDays in ms.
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

  const parsed = flashcardPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const [existing] = await db.select().from(flashcard).where(eq(flashcard.id, id)).limit(1);
    if (!existing) return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });

    const values: Record<string, unknown> = { updatedAt: Date.now() };
    if (parsed.data.deck !== undefined) values.deck = parsed.data.deck;
    if (parsed.data.front !== undefined) values.front = parsed.data.front;
    if (parsed.data.back !== undefined) values.back = parsed.data.back;
    if (parsed.data.bookmarked !== undefined) values.bookmarked = parsed.data.bookmarked;
    if (parsed.data.status !== undefined) {
      // Marking a status counts as a review and reschedules the card.
      const intervalDays = STATUS_INTERVAL_DAYS[parsed.data.status];
      values.status = parsed.data.status;
      values.reviewCount = existing.reviewCount + 1;
      values.intervalDays = intervalDays;
      values.dueAt = Date.now() + intervalDays * MS_PER_DAY;
    }

    const [row] = await db
      .update(flashcard)
      .set(values)
      .where(eq(flashcard.id, id))
      .returning();
    if (!row) return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });
    return NextResponse.json({ flashcard: row });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** DELETE /api/flashcards/[id] — hard delete (no soft-delete recovery). */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id === null) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const deleted = await db.delete(flashcard).where(eq(flashcard.id, id)).returning();
    if (deleted.length === 0) return NextResponse.json({ error: "Flashcard not found" }, { status: 404 });
    return NextResponse.json({ flashcard: deleted[0], deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
