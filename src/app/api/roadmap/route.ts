/**
 * Personalized Learning Roadmap API (PROJECT_SPEC §17).
 *
 * POST   — generate a plan for a target role and persist it (learningRoadmap +
 *          learningTask rows). Weak topics are derived deterministically from
 *          real evidence (assessment misses, target-role skill gaps, low topic
 *          scores) unless the caller overrides them explicitly. Mastered topics
 *          (assessment topic score >= 80) are skipped, never re-taught.
 * GET    — ?id=<n> returns one saved plan with tasks (including status);
 *          without ?id returns the saved-plan list with progress.
 * PATCH  — { taskId, status } updates a task's completion status.
 * DELETE — ?id=<n> deletes a roadmap and its tasks.
 *
 * No AI calls and no invented topics: if there is no evidence of a gap, the
 * generator's own honest fallback topics are used by generateRoadmap().
 */
import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assessmentAttempt, learningRoadmap, learningTask, resume, userProfile } from "@/db/schema";
import {
  generateRoadmap,
  type RoadmapPlan,
  type RoadmapTask,
} from "@/lib/learning/roadmap";
import { CAREER_PATHS, matchPath, type PathEvidence } from "@/lib/careers/paths";
import { parseJsonArray } from "@/lib/utils";
import { parseResumeDocument } from "@/types/resume";

// Roadmaps always reflect the live database (never build-time cached).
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
// Shared types
// ---------------------------------------------------------------------------

const taskStatusSchema = z.enum(["pending", "in-progress", "done", "skipped"]);
export type TaskStatus = z.infer<typeof taskStatusSchema>;

/** planType values produced by generateRoadmap (mirrors RoadmapPlan["planType"]). */
const PLAN_TYPES = new Set<string>(["7", "14", "30", "60", "90", "custom"]);

interface SavedTask extends RoadmapTask {
  id: number;
  status: TaskStatus;
  completedAt: number | null;
}

interface SavedPlan {
  id: number;
  title: string;
  planType: RoadmapPlan["planType"];
  targetRole: string | null;
  status: string;
  startDate: string | null;
  totalMinutes: number;
  assumptions: string;
  disclaimer: string;
  tasks: SavedTask[];
}

interface SavedPlanSummary {
  id: number;
  title: string;
  planType: string;
  targetRole: string | null;
  status: string;
  startDate: string | null;
  createdAt: number;
  progress: { total: number; done: number; percent: number };
}

function toSavedTask(row: typeof learningTask.$inferSelect): SavedTask {
  return {
    id: row.id,
    day: row.day,
    title: row.title,
    objective: row.objective ?? "",
    explanation: row.explanation ?? "",
    resources: parseJsonArray<RoadmapTask["resources"][number]>(row.resources, []),
    exercise: row.exercise ?? "",
    knowledgeCheck: row.knowledgeCheck ?? "",
    estimatedMinutes: row.estimatedMinutes,
    status: taskStatusSchema.parse(row.status),
    completedAt: row.completedAt,
  };
}

/**
 * Assumptions/disclaimer for saved plans. The wording mirrors generateRoadmap()
 * in src/lib/learning/roadmap.ts (which stores only tasks, one per day, each
 * with the plan's minutes-per-day as estimatedMinutes) so that a re-opened plan
 * always shows the assumptions its estimates were built on.
 */
function planMetaFromTasks(tasks: SavedTask[]): Pick<SavedPlan, "assumptions" | "disclaimer" | "totalMinutes"> {
  const totalMinutes = tasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const minutesPerDay = tasks[0]?.estimatedMinutes ?? 60;
  const days = tasks.length;
  return {
    totalMinutes,
    assumptions: `Assumes ${Math.round(minutesPerDay / 6) / 10} focused hours per day (${minutesPerDay} min), ${days} days, and that topics already demonstrated are skipped. Adjust the plan length or study time to reshape it.`,
    disclaimer:
      "This plan is generated from your recorded weak spots and target role. It is a study aid, not a guarantee of employment. Update it whenever your assessment results change.",
  };
}

// ---------------------------------------------------------------------------
// Evidence + weak-topic derivation (evidence-based, never invented)
// ---------------------------------------------------------------------------

/**
 * `assessmentAttempt.answers` stores the AttemptResult JSON from the
 * assessments feature: `topicScores: [{ topic, score, ... }]` and
 * `revisionItems: [{ topic, ... }]` (wrong answers). Parse defensively —
 * unparseable rows contribute nothing rather than guessing.
 */
function parseAttemptAnswers(raw: string | null): {
  topicScores: Array<{ topic: string; score: number }>;
  revisionTopics: string[];
} {
  const empty = { topicScores: [], revisionTopics: [] };
  if (!raw) return empty;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return empty;
    const record = parsed as Record<string, unknown>;

    const topicScores: Array<{ topic: string; score: number }> = [];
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

    const revisionTopics: string[] = [];
    if (Array.isArray(record.revisionItems)) {
      for (const entry of record.revisionItems) {
        if (entry && typeof entry === "object") {
          const e = entry as Record<string, unknown>;
          if (typeof e.topic === "string" && e.topic.trim()) revisionTopics.push(e.topic.trim());
        }
      }
    }

    return { topicScores, revisionTopics };
  } catch {
    return empty;
  }
}

/** PathEvidence for matchPath: profile + resume skills, assessment topic scores. */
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

/** Find the career path a target role refers to (exact title, then loose). */
function findPathForRole(targetRole: string) {
  const needle = targetRole.trim().toLowerCase();
  return (
    CAREER_PATHS.find((p) => p.title.toLowerCase() === needle) ??
    CAREER_PATHS.find((p) => p.title.toLowerCase().includes(needle) || needle.includes(p.title.toLowerCase())) ??
    null
  );
}

interface DerivedTopics {
  weakTopics: string[];
  masteredTopics: string[];
}

/**
 * Weak topics, deterministically derived from recorded evidence only:
 * 1. assessment revision topics (revisionItems, most-missed first),
 * 2. missing core skills of the target career path (via matchPath),
 * 3. lowest-scoring assessment topics ("focus areas", score < 60).
 * Topics demonstrated at score >= 80 are mastered and never re-taught.
 */
async function deriveWeakTopics(targetRole: string | null): Promise<DerivedTopics> {
  const evidence = await buildEvidence();

  const masteredTopics: string[] = [];
  for (const [topic, score] of evidence.topicScores) {
    if (score >= 80) masteredTopics.push(topic);
  }

  const candidates: string[] = [];

  // 1. Revision topics from assessment misses, most-missed first.
  const attempts = await db
    .select()
    .from(assessmentAttempt)
    .orderBy(desc(assessmentAttempt.startedAt), desc(assessmentAttempt.id));
  const missCounts = new Map<string, { topic: string; count: number }>();
  for (const attempt of attempts) {
    for (const topic of parseAttemptAnswers(attempt.answers).revisionTopics) {
      const key = topic.toLowerCase();
      const entry = missCounts.get(key) ?? { topic, count: 0 };
      entry.count += 1;
      missCounts.set(key, entry);
    }
  }
  candidates.push(
    ...[...missCounts.values()]
      .sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic))
      .map((e) => e.topic)
  );

  // 2. Missing (learnable) core skills of the target career path.
  if (targetRole) {
    const path = findPathForRole(targetRole);
    if (path) {
      candidates.push(...matchPath(path, evidence).missingSkills);
    }
  }

  // 3. Focus-area gaps: topics the user demonstrated weakness in (< 60).
  candidates.push(
    ...[...evidence.topicScores.entries()]
      .filter(([, score]) => score < 60)
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([topic]) => topic)
  );

  // De-duplicate case-insensitively; mastered topics are excluded up front.
  const seen = new Set(masteredTopics.map((t) => t.toLowerCase()));
  const weakTopics: string[] = [];
  for (const topic of candidates) {
    const key = topic.toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    weakTopics.push(topic);
    if (weakTopics.length >= 12) break;
  }

  return { weakTopics, masteredTopics };
}

// ---------------------------------------------------------------------------
// POST /api/roadmap — generate + persist
// ---------------------------------------------------------------------------

const generateInputSchema = z.object({
  targetRole: z.string().trim().min(1).max(160).nullish(),
  planDays: z.number().int().min(3).max(180),
  studyMinutesPerDay: z.number().int().min(15).max(360).optional(),
  /** Explicit override of the auto-detected weak topics. */
  weakTopics: z.array(z.string().trim().min(1).max(160)).max(24).optional(),
});

/** Local calendar date as YYYY-MM-DD (the plan's start date). */
function todayIsoDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = generateInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  const targetRole = input.targetRole?.trim() || null;

  try {
    const derived = await deriveWeakTopics(targetRole);
    // weakTopics provided in the request override the derived list entirely.
    const weakTopics =
      input.weakTopics !== undefined ? input.weakTopics.map((t) => t.trim()).filter(Boolean) : derived.weakTopics;

    const plan = generateRoadmap({
      targetRole,
      weakTopics,
      planDays: input.planDays,
      studyMinutesPerDay: input.studyMinutesPerDay ?? 60,
      masteredTopics: derived.masteredTopics,
    });

    const [roadmapRow] = await db
      .insert(learningRoadmap)
      .values({
        title: plan.title,
        planType: plan.planType,
        targetRole: plan.targetRole,
        startDate: todayIsoDate(),
      })
      .returning();

    try {
      if (plan.tasks.length > 0) {
        await db.insert(learningTask).values(
          plan.tasks.map((task: RoadmapTask) => ({
            roadmapId: roadmapRow.id,
            day: task.day,
            title: task.title,
            objective: task.objective,
            explanation: task.explanation,
            resources: JSON.stringify(task.resources),
            exercise: task.exercise,
            knowledgeCheck: task.knowledgeCheck,
            estimatedMinutes: task.estimatedMinutes,
            status: "pending",
          }))
        );
      }
    } catch (taskErr) {
      // Roll back the empty roadmap so no plan exists without its tasks.
      await db.delete(learningTask).where(eq(learningTask.roadmapId, roadmapRow.id));
      await db.delete(learningRoadmap).where(eq(learningRoadmap.id, roadmapRow.id));
      throw taskErr;
    }

    return NextResponse.json({ plan, roadmapId: roadmapRow.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to generate roadmap: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// GET /api/roadmap — saved plans
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get("id");

  try {
    if (idParam !== null) {
      const id = Number(idParam);
      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
      }

      const [row] = await db.select().from(learningRoadmap).where(eq(learningRoadmap.id, id)).limit(1);
      if (!row) {
        return NextResponse.json({ error: "Roadmap not found" }, { status: 404 });
      }

      const taskRows = await db
        .select()
        .from(learningTask)
        .where(eq(learningTask.roadmapId, id))
        .orderBy(learningTask.day, learningTask.id);
      const tasks = taskRows.map(toSavedTask);

      const plan: SavedPlan = {
        id: row.id,
        title: row.title,
        planType: (PLAN_TYPES.has(row.planType) ? row.planType : "custom") as RoadmapPlan["planType"],
        targetRole: row.targetRole,
        status: row.status,
        startDate: row.startDate,
        tasks,
        ...planMetaFromTasks(tasks),
      };
      return NextResponse.json({ plan, roadmapId: row.id });
    }

    // List view with progress (done/total).
    const rows = await db
      .select()
      .from(learningRoadmap)
      .orderBy(desc(learningRoadmap.createdAt), desc(learningRoadmap.id));
    const allTasks = await db.select().from(learningTask);

    const roadmaps: SavedPlanSummary[] = rows.map((row) => {
      const tasks = allTasks.filter((t) => t.roadmapId === row.id);
      const done = tasks.filter((t) => t.status === "done").length;
      const total = tasks.length;
      return {
        id: row.id,
        title: row.title,
        planType: row.planType,
        targetRole: row.targetRole,
        status: row.status,
        startDate: row.startDate,
        createdAt: row.createdAt,
        progress: { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 },
      };
    });

    return NextResponse.json({ roadmaps });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to load roadmap: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/roadmap — task status
// ---------------------------------------------------------------------------

const patchInputSchema = z.object({
  taskId: z.number().int().positive(),
  status: taskStatusSchema,
});

export async function PATCH(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patchInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }
  const { taskId, status } = parsed.data;

  try {
    const [existing] = await db.select().from(learningTask).where(eq(learningTask.id, taskId)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const [row] = await db
      .update(learningTask)
      .set({
        status,
        completedAt: status === "done" ? Date.now() : null,
        updatedAt: Date.now(),
      })
      .where(eq(learningTask.id, taskId))
      .returning();

    return NextResponse.json({ task: toSavedTask(row) });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to update task: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/roadmap?id=<n>
// ---------------------------------------------------------------------------

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const idParam = searchParams.get("id");
  const id = Number(idParam);
  if (idParam === null || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "id must be a positive integer" }, { status: 400 });
  }

  try {
    const [existing] = await db.select().from(learningRoadmap).where(eq(learningRoadmap.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Roadmap not found" }, { status: 404 });
    }

    await db.delete(learningTask).where(and(eq(learningTask.roadmapId, id)));
    await db.delete(learningRoadmap).where(eq(learningRoadmap.id, id));

    return NextResponse.json({ deleted: true, roadmapId: id });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to delete roadmap: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
