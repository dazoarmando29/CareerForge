/**
 * /api/jobs/safety — job posting safety checker (PROJECT_SPEC §21).
 *
 * POST runs the deterministic checkPostingSafety analyzer over pasted posting
 * text (plus optional contact/salary details) and returns a SafetyReport.
 * With `save: true` the posting and its flags are also persisted to the
 * jobPosting table. GET lists saved postings (newest first) with their parsed
 * safety flags; DELETE ?id= removes one.
 *
 * Honesty rules: the checker flags WARNING SIGNS with evidence and never
 * declares a company fraudulent — the returned disclaimer must always be
 * shown to the user. Nothing here scrapes or fetches external sites.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobPosting } from "@/db/schema";
import { checkPostingSafety, type SafetyFlag } from "@/lib/jobs/safety";
import { parseJsonArray } from "@/lib/utils";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

const safetyBodySchema = z
  .object({
    text: z
      .string()
      .min(30, "Posting text must be at least 30 characters")
      .max(30_000, "Posting text is too long (max 30,000 characters)"),
    contactEmail: z
      .string()
      .trim()
      .max(320, "Contact email is too long")
      .email("contactEmail must be a valid email address")
      .optional(),
    companyName: z.string().trim().min(2, "companyName is too short").max(200, "companyName is too long").optional(),
    postingUrl: z
      .string()
      .trim()
      .max(2_000, "postingUrl is too long")
      .url("postingUrl must be a valid URL")
      .refine((u) => /^https?:\/\//i.test(u), "postingUrl must start with http:// or https://")
      .optional(),
    salaryMin: z
      .number()
      .int("salaryMin must be a whole number")
      .min(0, "salaryMin cannot be negative")
      .max(10_000_000, "salaryMin is unrealistically large")
      .nullable()
      .optional(),
    salaryMax: z
      .number()
      .int("salaryMax must be a whole number")
      .min(0, "salaryMax cannot be negative")
      .max(10_000_000, "salaryMax is unrealistically large")
      .nullable()
      .optional(),
    save: z.boolean().optional(),
  })
  .refine(
    (d) => d.salaryMin == null || d.salaryMax == null || d.salaryMax >= d.salaryMin,
    { message: "salaryMax must be greater than or equal to salaryMin", path: ["salaryMax"] }
  );

/** Blank optional strings are treated as "not provided". */
function normalizeBody(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const body: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const key of ["contactEmail", "companyName", "postingUrl"]) {
    const value = body[key];
    if (typeof value === "string" && value.trim() === "") body[key] = undefined;
  }
  return body;
}

/** First 120 characters of the posting text, or the documented fallback. */
function deriveTitle(text: string): string {
  const firstLine = text.replace(/\s+/g, " ").trim().slice(0, 120).trim();
  return firstLine.length > 0 ? firstLine : "Imported posting";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsedBody = safetyBodySchema.safeParse(normalizeBody(body));
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }
    const { text, contactEmail, companyName, postingUrl, salaryMin, salaryMax, save } = parsedBody.data;

    const safety = checkPostingSafety({
      text,
      contactEmail: contactEmail ?? null,
      companyName: companyName ?? null,
      postingUrl: postingUrl ?? null,
      salaryMin: salaryMin ?? null,
      salaryMax: salaryMax ?? null,
    });

    let jobPostingId: number | undefined;
    if (save) {
      const [row] = await db
        .insert(jobPosting)
        .values({
          title: deriveTitle(text),
          companyName: companyName && companyName.trim().length > 1 ? companyName.trim() : "Unknown company",
          source: "manual",
          url: postingUrl ?? null,
          description: text,
          safetyFlags: JSON.stringify(safety.flags),
          salaryMin: salaryMin ?? null,
          salaryMax: salaryMax ?? null,
          salaryCurrency: "PHP",
          postedAt: null,
        })
        .returning({ id: jobPosting.id });
      jobPostingId = row.id;
    }

    return NextResponse.json({
      safety,
      ...(jobPostingId != null ? { jobPostingId } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to check posting safety: ${String(err)}` },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(jobPosting)
      .orderBy(desc(jobPosting.importedAt), desc(jobPosting.id));
    return NextResponse.json({
      postings: rows.map((r) => ({
        id: r.id,
        title: r.title,
        companyName: r.companyName,
        source: r.source,
        url: r.url,
        salaryMin: r.salaryMin,
        salaryMax: r.salaryMax,
        salaryCurrency: r.salaryCurrency,
        description: r.description,
        safetyFlags: parseJsonArray<SafetyFlag>(r.safetyFlags, []),
        importedAt: r.importedAt,
      })),
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    const deleted = await db.delete(jobPosting).where(eq(jobPosting.id, id)).returning({ id: jobPosting.id });
    if (deleted.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
