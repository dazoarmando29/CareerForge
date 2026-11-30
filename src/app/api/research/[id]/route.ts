/**
 * GET /api/research/[id] — one saved research report with its sources and the
 * company record (so the UI can re-run / refresh it). The stored report JSON is
 * narrowed defensively on read; blocked pages stay labeled as error sources.
 */
import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { company, companyResearch, researchSource } from "@/db/schema";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

interface StoredFinding {
  topic: string;
  finding: string | null;
  note?: string;
  confidence: string;
  verified: boolean;
  sourceUrl: string | null;
  sourceTitle: string | null;
  sourceKind?: string;
  researchedAt: number;
}

interface StoredReport {
  companyName: string;
  researchedAt: number;
  engine: "deterministic" | "deterministic+ai";
  findings: StoredFinding[];
  aiSummary: string | null;
  interviewQuestions: {
    reported: Array<{ question: string; sourceUrl: string | null; sourceTitle: string | null }>;
    practice: Array<{ question: string; why: string | null }>;
  };
  searchErrors: string[];
  sourceStatus: Record<string, string>;
}

function emptyReport(): StoredReport {
  return {
    companyName: "Unknown company",
    researchedAt: 0,
    engine: "deterministic",
    findings: [],
    aiSummary: null,
    interviewQuestions: { reported: [], practice: [] },
    searchErrors: [],
    sourceStatus: {},
  };
}

/** Reports are written by POST /api/research; still normalize before trusting the shape. */
function parseStoredReport(raw: string): StoredReport {
  try {
    const parsed = JSON.parse(raw) as Partial<StoredReport> | null;
    if (!parsed || typeof parsed !== "object") return emptyReport();
    return {
      companyName: typeof parsed.companyName === "string" ? parsed.companyName : "Unknown company",
      researchedAt: typeof parsed.researchedAt === "number" ? parsed.researchedAt : 0,
      engine: parsed.engine === "deterministic+ai" ? "deterministic+ai" : "deterministic",
      findings: Array.isArray(parsed.findings) ? (parsed.findings as StoredFinding[]) : [],
      aiSummary: typeof parsed.aiSummary === "string" ? parsed.aiSummary : null,
      interviewQuestions: {
        reported: Array.isArray(parsed.interviewQuestions?.reported) ? parsed.interviewQuestions.reported : [],
        practice: Array.isArray(parsed.interviewQuestions?.practice) ? parsed.interviewQuestions.practice : [],
      },
      searchErrors: Array.isArray(parsed.searchErrors)
        ? parsed.searchErrors.filter((e): e is string => typeof e === "string")
        : [],
      sourceStatus:
        parsed.sourceStatus && typeof parsed.sourceStatus === "object" ? parsed.sourceStatus : {},
    };
  } catch {
    return emptyReport();
  }
}

function normalizeConfidence(value: string): "high" | "medium" | "low" {
  return value === "high" || value === "low" ? value : "medium";
}

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  try {
    const [row] = await db.select().from(companyResearch).where(eq(companyResearch.id, id)).limit(1);
    if (!row) return NextResponse.json({ error: "Research not found" }, { status: 404 });

    const [companyRow] = await db.select().from(company).where(eq(company.id, row.companyId)).limit(1);
    const sourceRows = await db
      .select()
      .from(researchSource)
      .where(eq(researchSource.researchId, id));

    const report = parseStoredReport(row.report);
    const sources = sourceRows.map((s) => ({
      url: s.url,
      title: s.title,
      publishedAt: s.publishedAt,
      confidence: normalizeConfidence(s.confidence),
      snippet: s.snippet,
      verified: s.verified,
      // Keep blocked pages labeled as errors on saved reads too.
      status: report.sourceStatus[s.url] ?? (s.url.startsWith("manual://") ? "manual" : s.verified ? "fetched" : "snippet"),
    }));

    return NextResponse.json({
      research: {
        id: row.id,
        companyId: row.companyId,
        companyName: companyRow?.name ?? report.companyName,
        status: row.status,
        provider: row.provider,
        researchedAt: row.researchedAt,
        report,
      },
      sources,
      company: companyRow
        ? {
            id: companyRow.id,
            name: companyRow.name,
            website: companyRow.website,
            careersPage: companyRow.careersPage,
            linkedinUrl: companyRow.linkedinUrl,
          }
        : null,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
