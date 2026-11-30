import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { codingChallenge, codingSubmission } from "@/db/schema";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

/**
 * Coding/SQL submission history (spec §14). Server stores results only —
 * user code is executed exclusively in the browser sandbox.
 */

const submissionSchema = z.object({
  challengeId: z.string().max(60),
  challengeType: z.enum(["js", "sql"]),
  code: z.string().max(20_000),
  passed: z.boolean(),
  results: z.array(z.any()).max(50).default([]),
});

/** Ensure a challenge row exists (FK target) for built-in challenges. */
async function ensureChallengeRow(challengeId: string, challengeType: string, title: string): Promise<number> {
  const [existing] = await db
    .select()
    .from(codingChallenge)
    .where(eq(codingChallenge.title, `${challengeType}:${challengeId}`))
    .limit(1);
  if (existing) return existing.id;
  const [created] = await db
    .insert(codingChallenge)
    .values({
      title: `${challengeType}:${challengeId}`,
      description: title,
      language: challengeType === "sql" ? "sql" : "javascript",
      difficulty: "easy",
      starterCode: "",
      testCases: "[]",
      hints: "[]",
    })
    .returning();
  return created.id;
}

export async function GET() {
  try {
    const rows = await db.select().from(codingSubmission).orderBy(desc(codingSubmission.createdAt));
    return NextResponse.json({
      submissions: rows.map((r) => {
        let challengeId = "";
        try {
          const parsed = JSON.parse(r.results || "[]") as Array<{ challengeId?: string }>;
          challengeId = parsed?.[0]?.challengeId ?? "";
        } catch {
          challengeId = "";
        }
        return {
          id: r.id,
          challengeId,
          passed: r.passed,
          createdAt: r.createdAt,
        };
      }),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = submissionSchema.parse(body);
    const challengeRowId = await ensureChallengeRow(input.challengeId, input.challengeType, input.challengeId);
    const [saved] = await db
      .insert(codingSubmission)
      .values({
        challengeId: challengeRowId,
        code: input.code,
        passed: input.passed,
        results: JSON.stringify([{ challengeId: input.challengeId }, ...input.results].slice(0, 50)),
      })
      .returning();
    return NextResponse.json({ submission: { id: saved.id, passed: saved.passed, createdAt: saved.createdAt } }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Could not save submission: ${message}` }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const deleted = await db.delete(codingSubmission).where(eq(codingSubmission.id, id)).returning();
  if (deleted.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
