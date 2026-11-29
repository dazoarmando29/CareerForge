/**
 * Career Path Recommendation Engine API (PROJECT_SPEC §16).
 *
 * GET  /api/careers            — ranked career matches for the current user's
 *                                recorded evidence (profile, resume, assessments).
 * POST /api/careers { pathIds } — matches for specific paths, for side-by-side
 *                                comparison.
 *
 * Everything is deterministic and evidence-based: no AI calls, no invented
 * skills, no hardcoded salary figures (see each path's salaryNote). Scores are
 * estimates, never hiring predictions — see the disclaimer in every response.
 */
import { NextRequest, NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessmentAttempt, resume, userProfile } from "@/db/schema";
import {
  CAREER_PATHS,
  matchPath,
  rankPaths,
  type PathEvidence,
  type PathMatch,
} from "@/lib/careers/paths";
import { parseJsonArray } from "@/lib/utils";
import { parseResumeDocument } from "@/types/resume";

// Career matches always reflect the live database (never build-time cached).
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

// ---------------------------------------------------------------------------
// Assessment answers parsing (AttemptResult JSON stored by the assessments
// feature in `assessmentAttempt.answers`)
// ---------------------------------------------------------------------------

interface AttemptTopicScore {
  topic: string;
  score: number;
}

interface ParsedAttemptAnswers {
  topicScores: AttemptTopicScore[];
}

/**
 * `assessmentAttempt.answers` stores the AttemptResult JSON, which includes
 * `topicScores: [{ topic, score, ... }]`. Older rows may hold plain graded
 * answer arrays — anything unparseable yields no topic scores (never a guess).
 */
function parseAttemptAnswers(raw: string | null): ParsedAttemptAnswers {
  const empty: ParsedAttemptAnswers = { topicScores: [] };
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return empty;
    const record = parsed as Record<string, unknown>;
    const topicScores: AttemptTopicScore[] = [];
    if (Array.isArray(record.topicScores)) {
      for (const entry of record.topicScores) {
        if (entry && typeof entry === "object") {
          const e = entry as Record<string, unknown>;
          if (typeof e.topic === "string" && e.topic.trim() && typeof e.score === "number" && Number.isFinite(e.score)) {
            topicScores.push({ topic: e.topic.trim(), score: e.score });
          }
        }
      }
    }
    return { topicScores };
  } catch {
    return empty;
  }
}

// ---------------------------------------------------------------------------
// Evidence assembly
// ---------------------------------------------------------------------------

/**
 * Build PathEvidence strictly from what the user has recorded:
 * - skills: lowercased union of profile.technicalSkills + resume skills section names
 * - topicScores: from the latest attempt per assessment (most recent wins)
 * - preferredRoles: profile.preferredRoles (lowercased)
 * - hasProjects / hasEducation: profile fields + resume sections
 */
async function buildEvidence(): Promise<PathEvidence> {
  const [profile] = await db.select().from(userProfile).limit(1);
  const resumes = await db
    .select()
    .from(resume)
    .where(isNull(resume.archivedAt))
    .orderBy(desc(resume.updatedAt), desc(resume.id));

  const skills = new Set<string>();
  const addSkill = (value: string) => {
    const token = value.trim().toLowerCase();
    if (token) skills.add(token);
  };

  for (const skill of parseJsonArray<string>(profile?.technicalSkills ?? "[]", [])) {
    if (typeof skill === "string") addSkill(skill);
  }

  // Every non-archived resume is the user's own recorded evidence — collect
  // skills sections and project/education presence across all of them.
  let hasProjects = parseJsonArray<string>(profile?.personalProjects ?? "[]", []).length > 0;
  let hasEducation = Boolean(profile?.educationLevel || profile?.courseDegree || profile?.graduationDate);

  for (const row of resumes) {
    try {
      const doc = parseResumeDocument(row.document);
      for (const section of doc.sections) {
        if (!section.visible) continue;
        if (section.type === "skills") {
          for (const item of section.items) addSkill(item.name);
        } else if (section.type === "projects") {
          if (section.items.some((i) => i.title.trim() || i.description.trim() || i.tech.trim())) hasProjects = true;
        } else if (section.type === "education") {
          if (section.items.some((i) => i.degree.trim() || i.school.trim())) hasEducation = true;
        }
      }
    } catch {
      // Unparseable document: skip it rather than invent evidence.
    }
  }

  // Latest attempt per assessment; later attempts overwrite earlier topic scores.
  const attempts = await db
    .select()
    .from(assessmentAttempt)
    .orderBy(desc(assessmentAttempt.startedAt), desc(assessmentAttempt.id));
  const topicScores = new Map<string, number>();
  const seenAssessments = new Set<number>();
  for (const attempt of attempts) {
    if (seenAssessments.has(attempt.assessmentId)) continue;
    seenAssessments.add(attempt.assessmentId);
    for (const { topic, score } of parseAttemptAnswers(attempt.answers).topicScores) {
      topicScores.set(topic, score);
    }
  }

  return {
    skills,
    topicScores,
    preferredRoles: parseJsonArray<string>(profile?.preferredRoles ?? "[]", [])
      .filter((r): r is string => typeof r === "string")
      .map((r) => r.toLowerCase()),
    hasProjects,
    hasEducation,
  };
}

// ---------------------------------------------------------------------------
// GET /api/careers — ranked matches
// ---------------------------------------------------------------------------

export async function GET() {
  try {
    const evidence = await buildEvidence();
    const matches: PathMatch[] = rankPaths(evidence);
    return NextResponse.json({
      matches,
      disclaimer: matches[0]?.disclaimer ?? "",
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to rank career paths: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// POST /api/careers — side-by-side comparison of specific paths
// ---------------------------------------------------------------------------

const compareInputSchema = z.object({
  pathIds: z.array(z.string().trim().min(1)).min(1).max(CAREER_PATHS.length),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = compareInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  const requested = parsed.data.pathIds;
  const byId = new Map(CAREER_PATHS.map((p) => [p.id, p]));
  const unknownIds = requested.filter((id) => !byId.has(id));
  if (unknownIds.length > 0) {
    return NextResponse.json({ error: `Unknown path id(s): ${unknownIds.join(", ")}` }, { status: 400 });
  }

  try {
    const evidence = await buildEvidence();
    // De-duplicate ids, then rank the requested paths like the main listing.
    const ids = [...new Set(requested)];
    const matches = ids
      .map((id) => matchPath(byId.get(id) as (typeof CAREER_PATHS)[number], evidence))
      .sort((a, b) => b.compatibility - a.compatibility);
    return NextResponse.json({ matches });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to compare career paths: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
