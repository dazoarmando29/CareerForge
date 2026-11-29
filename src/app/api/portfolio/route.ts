import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { portfolioProject, type PortfolioProjectRow } from "@/db/schema";

// Portfolio data must always reflect the live database (never build-time cached).
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// Storage conventions for the portfolioProject text columns (PROJECT_SPEC §22)
// ---------------------------------------------------------------------------
//
// `requirements` (JSON): the blueprint carries TWO separate lists — the
// functional requirements and the build order ("steps") — but the table has a
// single `requirements` column. They are never merged into one list and no
// other column is abused for steps. The column stores a wrapper object:
//
//   JSON.stringify({ items: requirements, steps })
//
// Reading is defensive: a bare array (other/older writers) is treated as
// `{ items: array, steps: [] }`; an object with items/steps is used as is;
// anything else falls back to empty lists.
//
// `skills`, `milestones`, `resumeBullets`, `interviewQuestions`, `links` and
// `screenshots` store plain JSON string arrays. `testingRequirements` and
// `readmeOutline` are plain text columns, but their data is a list, so they
// also store a JSON string array (parsed back defensively). `stack` is a
// human-readable text column: string arrays are joined with "; ".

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

/** Normalize an API list: trim entries and drop blanks. */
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

/**
 * Create payload (from a blueprint or a blank project). `blueprintId` is
 * accepted for provenance/traceability of the request, but the schema has no
 * column for it, so it is NOT persisted — the project stands on its own.
 */
const portfolioProjectInputSchema = z.object({
  blueprintId: z.string().max(120).optional(),
  title: z.string().max(300).refine((s) => s.trim().length > 0, { message: "must not be blank" }),
  objective: z.string().max(4000).optional().default(""),
  targetRole: z.string().max(200).nullable().optional(),
  skills: stringListSchema.default([]),
  requirements: stringListSchema.default([]),
  steps: stringListSchema.default([]),
  stack: stackSchema.optional(),
  difficulty: difficultySchema.default("beginner"),
  milestones: stringListSchema.default([]),
  testingRequirements: stringListSchema.default([]),
  readmeOutline: stringListSchema.default([]),
  resumeBullets: stringListSchema.default([]),
  interviewQuestions: stringListSchema.default([]),
  links: stringListSchema.default([]),
  screenshots: stringListSchema.default([]),
  status: projectStatusSchema.default("planned"),
  progress: z.number().int().min(0).max(100).default(0),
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

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

/** GET /api/portfolio — list saved portfolio projects (newest first). */
export async function GET() {
  try {
    const rows = await db
      .select()
      .from(portfolioProject)
      .orderBy(desc(portfolioProject.updatedAt), desc(portfolioProject.id));
    return NextResponse.json({ projects: rows.map(toDto) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}

/** POST /api/portfolio — create a project, usually from a blueprint. */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = portfolioProjectInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: zodErrorMessage(parsed.error) }, { status: 400 });
  }

  try {
    const input = parsed.data;
    const [row] = await db
      .insert(portfolioProject)
      .values({
        title: input.title.trim(),
        objective: input.objective.trim() || null,
        targetRole: input.targetRole ?? null,
        skills: JSON.stringify(cleanList(input.skills)),
        // Requirements/steps storage convention (see file header).
        requirements: JSON.stringify({ items: cleanList(input.requirements), steps: cleanList(input.steps) }),
        stack: toStackText(input.stack),
        difficulty: input.difficulty,
        milestones: JSON.stringify(cleanList(input.milestones)),
        testingRequirements: JSON.stringify(cleanList(input.testingRequirements)),
        readmeOutline: JSON.stringify(cleanList(input.readmeOutline)),
        resumeBullets: JSON.stringify(cleanList(input.resumeBullets)),
        interviewQuestions: JSON.stringify(cleanList(input.interviewQuestions)),
        links: JSON.stringify(cleanList(input.links)),
        screenshots: JSON.stringify(cleanList(input.screenshots)),
        progress: input.progress,
        status: input.status,
      })
      .returning();
    return NextResponse.json({ project: toDto(row) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
