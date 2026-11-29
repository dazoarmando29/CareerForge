import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import {
  company,
  flashcard,
  generatedDocument,
  interviewSession,
  jobApplication,
  portfolioProject,
  resume,
} from "@/db/schema";
import { fuzzyScore, searchItems, PAGE_DESTINATIONS, type SearchHit, type SearchHitType } from "@/lib/search/fuzzy";

// Global search must always reflect the live database (never build-time cached).
export const dynamic = "force-dynamic";

/** Hard cap on aggregated results (spec §27). */
const MAX_RESULTS = 20;

/**
 * Rows scanned per table before fuzzy ranking. A per-table recency window keeps
 * the scan cheap on large tables; the personal SQLite database stays fully
 * scanned in practice.
 */
const SCAN_LIMIT = 500;

/** A candidate row with its best fuzzy score, waiting to be merged. */
interface ScoredHit {
  hit: SearchHit;
  score: number;
}

/**
 * GET /api/search?q=<query> — aggregated global search (spec §27).
 *
 * Fuzzy-ranks page destinations plus resumes, job applications, flashcards,
 * generated documents, portfolio projects, companies and interview sessions.
 * Returns `{ results: Array<{ type, id, title, subtitle, href }> }` (max 20),
 * sorted by score with pages winning ties for predictable quick jump.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();

    if (q.length < 2 || q.length > 100) {
      return NextResponse.json({ error: "q must be between 2 and 100 characters" }, { status: 400 });
    }

    // --- Pages: static module destinations, always win ties -----------------
    const pageHits: ScoredHit[] = searchItems(q, [...PAGE_DESTINATIONS], (page) => [page.title, page.href]).map(
      ({ item, score }) => ({
        hit: { type: "page", id: item.href, title: item.title, subtitle: item.href, href: item.href },
        score,
      })
    );

    // --- Resumes ------------------------------------------------------------
    const resumeRows = await db
      .select({ id: resume.id, title: resume.title, targetRole: resume.targetRole })
      .from(resume)
      .orderBy(desc(resume.createdAt))
      .limit(SCAN_LIMIT);
    const resumeHits: ScoredHit[] = searchItems(q, resumeRows, (row) => [row.title, row.targetRole ?? ""]).map(
      ({ item, score }) => ({
        hit: {
          type: "resume",
          id: String(item.id),
          title: item.title,
          subtitle: item.targetRole,
          href: "/resume-studio",
        },
        score,
      })
    );

    // --- Job applications ---------------------------------------------------
    const applicationRows = await db
      .select({
        id: jobApplication.id,
        companyName: jobApplication.companyName,
        jobTitle: jobApplication.jobTitle,
        status: jobApplication.status,
      })
      .from(jobApplication)
      .orderBy(desc(jobApplication.createdAt))
      .limit(SCAN_LIMIT);
    const applicationHits: ScoredHit[] = searchItems(
      q,
      applicationRows,
      (row) => [row.companyName, row.jobTitle, row.status]
    ).map(({ item, score }) => ({
      hit: {
        type: "application",
        id: String(item.id),
        title: item.jobTitle,
        subtitle: `${item.companyName} · ${item.status}`,
        href: "/job-tracker",
      },
      score,
    }));

    // --- Flashcards (Answer Bank) ------------------------------------------
    const flashcardRows = await db
      .select({ id: flashcard.id, deck: flashcard.deck, front: flashcard.front })
      .from(flashcard)
      .orderBy(desc(flashcard.createdAt))
      .limit(SCAN_LIMIT);
    const flashcardHits: ScoredHit[] = searchItems(q, flashcardRows, (row) => [row.deck, row.front]).map(
      ({ item, score }) => ({
        hit: {
          type: "card",
          id: String(item.id),
          title: item.front.length > 90 ? `${item.front.slice(0, 89)}…` : item.front,
          subtitle: item.deck,
          href: "/answer-bank",
        },
        score,
      })
    );

    // --- Generated documents -----------------------------------------------
    const documentRows = await db
      .select({ id: generatedDocument.id, title: generatedDocument.title, type: generatedDocument.type })
      .from(generatedDocument)
      .orderBy(desc(generatedDocument.createdAt))
      .limit(SCAN_LIMIT);
    const documentHits: ScoredHit[] = searchItems(q, documentRows, (row) => [row.title, row.type]).map(
      ({ item, score }) => ({
        hit: {
          type: "document",
          id: String(item.id),
          title: item.title,
          subtitle: item.type,
          href: "/documents",
        },
        score,
      })
    );

    // --- Portfolio projects -------------------------------------------------
    const projectRows = await db
      .select({ id: portfolioProject.id, title: portfolioProject.title, targetRole: portfolioProject.targetRole })
      .from(portfolioProject)
      .orderBy(desc(portfolioProject.createdAt))
      .limit(SCAN_LIMIT);
    const projectHits: ScoredHit[] = searchItems(q, projectRows, (row) => [row.title, row.targetRole ?? ""]).map(
      ({ item, score }) => ({
        hit: {
          type: "project",
          id: String(item.id),
          title: item.title,
          subtitle: item.targetRole,
          href: "/portfolio",
        },
        score,
      })
    );

    // --- Companies ----------------------------------------------------------
    const companyRows = await db
      .select({ id: company.id, name: company.name, industry: company.industry })
      .from(company)
      .orderBy(desc(company.createdAt))
      .limit(SCAN_LIMIT);
    const companyHits: ScoredHit[] = searchItems(q, companyRows, (row) => [row.name, row.industry ?? ""]).map(
      ({ item, score }) => ({
        hit: {
          type: "company",
          id: String(item.id),
          title: item.name,
          subtitle: item.industry,
          href: "/company-research",
        },
        score,
      })
    );

    // --- Interview sessions -------------------------------------------------
    const sessionRows = await db
      .select({ id: interviewSession.id, interviewType: interviewSession.interviewType, status: interviewSession.status })
      .from(interviewSession)
      .orderBy(desc(interviewSession.createdAt))
      .limit(SCAN_LIMIT);
    const sessionHits: ScoredHit[] = searchItems(q, sessionRows, (row) => [row.interviewType, row.status]).map(
      ({ item, score }) => ({
        hit: {
          type: "session",
          id: String(item.id),
          title: `${item.interviewType.charAt(0).toUpperCase()}${item.interviewType.slice(1)} interview`,
          subtitle: item.status,
          href: "/interview-coach",
        },
        score,
      })
    );

    // --- Merge: score desc, pages win ties, then alphabetical ---------------
    const typeRank: Record<SearchHitType, number> = {
      page: 0,
      resume: 1,
      application: 1,
      card: 1,
      document: 1,
      company: 1,
      project: 1,
      session: 1,
    };
    const merged = [...pageHits, ...resumeHits, ...applicationHits, ...flashcardHits, ...documentHits, ...projectHits, ...companyHits, ...sessionHits];
    merged.sort(
      (a, b) =>
        b.score - a.score ||
        typeRank[a.hit.type] - typeRank[b.hit.type] ||
        a.hit.title.localeCompare(b.hit.title)
    );

    const results: SearchHit[] = merged.slice(0, MAX_RESULTS).map((entry) => entry.hit);
    return NextResponse.json({ results });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
