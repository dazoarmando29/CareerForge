import { NextResponse } from "next/server";
import { and, desc, eq, like, or, type SQL } from "drizzle-orm";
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

const flashcardStatusSchema = z.enum(["difficult", "needs-practice", "familiar", "mastered"]);
export type FlashcardStatus = z.infer<typeof flashcardStatusSchema>;

/** POST body (spec §26): a question/answer pair filed under a deck. */
const flashcardInputSchema = z.object({
  deck: z.string().trim().min(1).max(60).default("General"),
  front: z.string().trim().min(1).max(2000),
  back: z.string().trim().min(1).max(8000),
});

/**
 * GET /api/flashcards — list flashcards (Personal Answer Bank).
 * Query params:
 *   ?q=<text>      substring search over front, back and deck
 *   ?deck=<name>   exact deck filter
 *   ?status=<status> exact status filter (difficult | needs-practice | familiar | mastered)
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q");
    const deck = searchParams.get("deck");
    const status = searchParams.get("status");

    const conditions: SQL[] = [];
    if (deck) {
      conditions.push(eq(flashcard.deck, deck));
    }
    if (status) {
      const parsedStatus = flashcardStatusSchema.safeParse(status);
      if (!parsedStatus.success) {
        return NextResponse.json({ error: "status must be difficult | needs-practice | familiar | mastered" }, { status: 400 });
      }
      conditions.push(eq(flashcard.status, parsedStatus.data));
    }
    if (q) {
      // LIKE is case-insensitive for ASCII in SQLite; % and _ in q act as
      // wildcards (harmless for a personal answer bank's search box).
      const pattern = `%${q}%`;
      const search = or(
        like(flashcard.front, pattern),
        like(flashcard.back, pattern),
        like(flashcard.deck, pattern)
      );
      if (search) conditions.push(search);
    }

    const flashcards = await db
      .select()
      .from(flashcard)
      .where(and(...conditions))
      .orderBy(desc(flashcard.createdAt), desc(flashcard.id));

    return NextResponse.json({ flashcards });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * POST /api/flashcards — create a flashcard.
 * Validated with flashcardInputSchema (deck 1..60 defaulting to "General",
 * front 1..2000, back 1..8000). Scheduling fields start at their schema
 * defaults and are advanced by PATCH /api/flashcards/[id] when the user
 * marks practice status.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = flashcardInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const [row] = await db
      .insert(flashcard)
      .values({
        deck: parsed.data.deck,
        front: parsed.data.front,
        back: parsed.data.back,
      })
      .returning();

    return NextResponse.json({ flashcard: row }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
