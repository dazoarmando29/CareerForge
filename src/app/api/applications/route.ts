import { NextResponse } from "next/server";
import { and, desc, eq, isNotNull, isNull, like, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { jobApplication } from "@/db/schema";
import { findDuplicates } from "@/lib/jobs/tracker";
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

/**
 * GET /api/applications — list applications.
 * Query params:
 *   ?status=<JobStatus>  filter by status
 *   ?q=<text>            substring search over company name and job title
 *   ?archived=1          list archived applications instead of active ones
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q");
    const archived = searchParams.get("archived");

    const conditions: SQL[] = [];
    // Default lists active (not archived) applications; ?archived=1 flips to archived only.
    conditions.push(archived === "1" ? isNotNull(jobApplication.archivedAt) : isNull(jobApplication.archivedAt));
    if (status) {
      conditions.push(eq(jobApplication.status, status));
    }
    if (q) {
      // LIKE is case-insensitive for ASCII in SQLite; % and _ in q act as
      // wildcards (harmless for a personal tracker's search box).
      const pattern = `%${q}%`;
      const search = or(like(jobApplication.companyName, pattern), like(jobApplication.jobTitle, pattern));
      if (search) conditions.push(search);
    }

    const applications = await db
      .select()
      .from(jobApplication)
      .where(and(...conditions))
      .orderBy(desc(jobApplication.createdAt), desc(jobApplication.id));

    return NextResponse.json({ applications: applications.map(withParsedLabels) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/**
 * POST /api/applications — create an application.
 * Validated with jobApplicationInputSchema. Duplicate company + title (same
 * normalized string) is NOT rejected: the application is still created and the
 * response carries `duplicateWarning` so the UI can surface a non-blocking
 * warning (the user decides whether to keep both).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = jobApplicationInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const input = parsed.data;

    // Duplicate detection across all rows (including archived ones) via the
    // shared normalizer in @/lib/jobs/tracker.
    const existing = await db.select().from(jobApplication);
    const duplicates = findDuplicates(existing, {
      companyName: input.companyName,
      jobTitle: input.jobTitle,
    });

    const [created] = await db
      .insert(jobApplication)
      .values({
        companyName: input.companyName,
        jobTitle: input.jobTitle,
        postingUrl: input.postingUrl ?? null,
        appliedAt: input.appliedAt,
        contactName: input.contactName,
        contactEmail: input.contactEmail ?? null,
        resumeVersionLabel: input.resumeVersionLabel,
        resumeId: input.resumeId,
        coverLetter: input.coverLetter,
        salaryRange: input.salaryRange,
        workArrangement: input.workArrangement,
        status: input.status,
        interviewAt: input.interviewAt,
        followUpAt: input.followUpAt,
        notes: input.notes,
        feedback: input.feedback,
        rejectionReason: input.rejectionReason,
        // `labels` is a JSON array of tag strings stored as text.
        labels: JSON.stringify(input.labels ?? []),
      })
      .returning();
    const application = withParsedLabels(created);

    const responseBody: { created: true; application: typeof application; duplicateWarning?: string } = {
      created: true,
      application,
    };
    if (duplicates.length > 0) {
      const sample = duplicates[0];
      responseBody.duplicateWarning =
        `Possible duplicate: ${duplicates.length} existing application(s) match "${input.jobTitle}" at ` +
        `"${input.companyName}" (closest: ${sample.jobTitle} at ${sample.companyName} — ${sample.status}). ` +
        `This application was saved anyway; review both and archive the extra one if needed.`;
    }

    return NextResponse.json(responseBody, { status: 200 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
