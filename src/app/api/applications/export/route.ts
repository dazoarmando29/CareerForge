import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { jobApplication } from "@/db/schema";
import { applicationsToCsv } from "@/lib/jobs/tracker";

// Export must always run against the live database (never build-time cached).
export const dynamic = "force-dynamic";

/**
 * GET /api/applications/export — CSV export of every application
 * (active and archived), UTF-8 with BOM so Excel opens it correctly.
 */
export async function GET() {
  try {
    const rows = await db
      .select()
      .from(jobApplication)
      .orderBy(desc(jobApplication.createdAt), desc(jobApplication.id));

    const csv = applicationsToCsv(rows.map((row) => ({ ...row })));
    const filename = `job_applications_${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
