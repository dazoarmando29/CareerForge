import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { portfolioProject, type PortfolioProjectRow } from "@/db/schema";

// Live database access on every request (never build-time cached).
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Storage conventions (same as src/app/api/portfolio/route.ts — kept identical
// on purpose so read/write behaviour never drifts between the two routes).
//
// `requirements` (JSON) holds a wrapper, never a merged list:
//   JSON.stringify({ items: requirements, steps })
// A bare array on read is treated as `{ items: array, steps: [] }`.
// `testingRequirements` / `readmeOutline` hold JSON string arrays in their
// text columns; `stack` holds human-readable text (arrays joined with "; ").
// ---------------------------------------------------------------------------

export interface RequirementsPayload {
  items: string[];
  steps: string[];
}

export interface PortfolioProjectDto {
  id: number;
  title: string;
  objective: string | null;
  targetRole: string | null;
  skills: string[];
  requirements: RequirementsPayload;
  stack: string | null;
  difficulty: string;
  milestones: string[];
  testingRequirements: string[];
  readmeOutline: string[];
  resumeBullets: string[];
  interviewQuestions: string[];
  links: string[];
  screenshots: string[];
  progress: number;
  status: string;
  createdAt: number;
  updatedAt: number;
}

function parseStringList(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === "string");
    }
  } catch {
    // Not JSON — treat the column as plain text (one entry per line).
  }
  return value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseRequirements(value: string | null): RequirementsPayload {
  if (!value) return { items: [], steps: [] };
  try {
    const parsed: unknown = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return { items: parsed.filter((v): v is string => typeof v === "string"), steps: [] };
    }
    if (parsed && typeof parsed === "object") {
      const wrapper = parsed as { items?: unknown; steps?: unknown };
      return {
        items: Array.isArray(wrapper.items) ? wrapper.items.filter((v): v is string => typeof v === "string") : [],
        steps: Array.isArray(wrapper.steps) ? wrapper.steps.filter((v): v is string => typeof v === "string") : [],
      };
    }
  } catch {
    // Malformed JSON — fall through to empty lists (never crash a read).
  }
  return { items: [], steps: [] };
}

function toDto(row: PortfolioProjectRow): PortfolioProjectDto {
  return {
    id: row.id,
    title: row.title,
    objective: row.objective,
    targetRole: row.targetRole,
    skills: parseStringList(row.skills),
    requirements: parseRequirements(row.requirements),
    stack: row.stack,
    difficulty: row.difficulty,
    milestones: parseStringList(row.milestones),
    testingRequirements: parseStringList(row.testingRequirements),
    readmeOutline: parseStringList(row.readmeOutline),
    resumeBullets: parseStringList(row.resumeBullets),
    interviewQuestions: parseStringList(row.interviewQuestions),
    links: parseStringList(row.links),
    screenshots: parseStringList(row.screenshots),
    progress: row.progress,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function cleanList(values: string[]): string[] {
  return values.map((v) => v.trim()).filter(Boolean);
}

function toStackText(stack: string | string[] | undefined): string | null {
  if (stack == null) return null;
  const text = Array.isArray(stack)
    ? cleanList(stack).join("; ")
    : stack.trim();
  return text.length > 0 ? text : null;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const stringListSchema = z.array(z.string().max(2000)).max(300);
const stackSchema = z.union([z.string().max(1000), stringListSchema]);
const projectStatusSchema = z.enum(["planned", "in-progress", "completed"]);
const difficultySchema = z.enum(["beginner", "intermediate", "advanced"]);

/** Partial update. Absent fields are left untouched; `null` clears a field. */
const portfolioProjectPatchSchema = z.object({
  title: z.string().max(300).refine((s) => s.trim().length > 0, { message: "must not be blank" }).optional(),
  objective: z.string().max(4000).nullable().optional(),
  targetRole: z.string().max(200).nullable().optional(),
  skills: stringListSchema.optional(),
  requirements: stringListSchema.optional(),
  steps: stringListSchema.optional(),
  stack: stackSchema.nullable().optional(),
  difficulty: difficultySchema.optional(),
  milestones: stringListSchema.optional(),
  testingRequirements: stringListSchema.optional(),
  readmeOutline: stringListSchema.optional(),
  resumeBullets: stringListSchema.optional(),
  interviewQuestions: stringListSchema.optional(),
  links: stringListSchema.optional(),
  screenshots: stringListSchema.optional(),
  status: projectStatusSchema.optional(),
  progress: z.number().int().min(0).max(100).optional(),
});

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

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/**
 * PATCH /api/portfolio/[id] — partial update: status (planned | in-progress |
 * completed), progress (0-100), links/screenshots arrays, and the same
 * requirements/steps wrapper convention (each half is merged with the stored
 * one, so updating steps never loses requirements and vice versa).
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "Invalid project id" }, { status: 400 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = portfolioProjectPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  if (Object.keys(input).length === 0) {
    return NextResponse.json({ error: "Provide at least one field to update" }, { status: 400 });
  }

  try {
    const [existing] = await db.select().from(portfolioProject).where(eq(portfolioProject.id, id));
    if (!existing) return NextResponse.json({ error: "Project not found" }, { status: 404 });

    const updates: Partial<typeof portfolioProject.$inferInsert> = { updatedAt: Date.now() };

    if (input.title !== undefined) updates.title = input.title.trim();
    if (input.objective !== undefined) updates.objective = input.objective == null ? null : input.objective.trim() || null;
    if (input.targetRole !== undefined) updates.targetRole = input.targetRole == null ? null : input.targetRole.trim() || null;
    if (input.skills !== undefined) updates.skills = JSON.stringify(cleanList(input.skills));
    if (input.requirements !== undefined || input.steps !== undefined) {
      // Requirements/steps wrapper convention (see header): merge per half.
      const current = parseRequirements(existing.requirements);
      updates.requirements = JSON.stringify({
        items: input.requirements !== undefined ? cleanList(input.requirements) : current.items,
        steps: input.steps !== undefined ? cleanList(input.steps) : current.steps,
      });
    }
    if (input.stack !== undefined) updates.stack = input.stack == null ? null : toStackText(input.stack);
    if (input.difficulty !== undefined) updates.difficulty = input.difficulty;
    if (input.milestones !== undefined) updates.milestones = JSON.stringify(cleanList(input.milestones));
    if (input.testingRequirements !== undefined) {
      updates.testingRequirements = JSON.stringify(cleanList(input.testingRequirements));
    }
    if (input.readmeOutline !== undefined) updates.readmeOutline = JSON.stringify(cleanList(input.readmeOutline));
    if (input.resumeBullets !== undefined) updates.resumeBullets = JSON.stringify(cleanList(input.resumeBullets));
    if (input.interviewQuestions !== undefined) {
      updates.interviewQuestions = JSON.stringify(cleanList(input.interviewQuestions));
    }
    if (input.links !== undefined) updates.links = JSON.stringify(cleanList(input.links));
    if (input.screenshots !== undefined) updates.screenshots = JSON.stringify(cleanList(input.screenshots));
    if (input.status !== undefined) updates.status = input.status;
    if (input.progress !== undefined) updates.progress = input.progress;

    const [row] = await db
      .update(portfolioProject)
      .set(updates)
      .where(eq(portfolioProject.id, id))
      .returning();
    return NextResponse.json({ project: toDto(row) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** DELETE /api/portfolio/[id] — remove a saved project. */
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const id = parseId(params.id);
  if (id == null) return NextResponse.json({ error: "Invalid project id" }, { status: 400 });

  try {
    const deleted = await db.delete(portfolioProject).where(eq(portfolioProject.id, id)).returning();
    if (deleted.length === 0) return NextResponse.json({ error: "Project not found" }, { status: 404 });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
