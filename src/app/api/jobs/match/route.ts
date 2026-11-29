/**
 * POST /api/jobs/match — match a job description (pasted text or a saved
 * jobPosting) against a resume + the user profile (PROJECT_SPEC §9).
 * Deterministic and honest: requirement states are demonstrated | self-reported
 * | partial | missing | unknown — never inflated.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { jobMatch, jobPosting, resume, userProfile, type JobPostingRow } from "@/db/schema";
import { collectEvidence, matchJob, parseJobDescription } from "@/lib/jobs/jd-parse";
import { parsedJobRequirementsSchema, type ParsedJobRequirements } from "@/types/job";
import type { ProfileDto } from "@/types/profile";
import { parseResumeDocument } from "@/types/resume";
import { parseJsonArray } from "@/lib/utils";

const matchBodySchema = z
  .object({
    text: z
      .string()
      .min(50, "Job description must be at least 50 characters")
      .max(30_000, "Job description is too long (max 30,000 characters)")
      .optional(),
    jobPostingId: z.number().int().positive().optional(),
    resumeId: z.number().int().positive().optional(),
  })
  .refine((b) => b.text !== undefined || b.jobPostingId !== undefined, {
    message: "Provide a job description (text) or a saved posting (jobPostingId)",
  });

/** Row → ProfileDto, same conventions as src/app/api/profile/route.ts. */
function toProfileDto(row: typeof userProfile.$inferSelect): ProfileDto {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    location: row.location,
    educationLevel: row.educationLevel,
    courseDegree: row.courseDegree,
    graduationDate: row.graduationDate,
    workExperienceYears: row.workExperienceYears,
    internships: parseJsonArray<string>(row.internships, []),
    employmentHistory: parseJsonArray<string>(row.employmentHistory, []),
    employmentStatus: row.employmentStatus,
    employmentGapMonths: row.employmentGapMonths,
    technicalSkills: parseJsonArray<string>(row.technicalSkills, []),
    softSkills: parseJsonArray<string>(row.softSkills, []),
    certifications: parseJsonArray<string>(row.certifications, []),
    personalProjects: parseJsonArray<string>(row.personalProjects, []),
    preferredRoles: parseJsonArray<string>(row.preferredRoles, []),
    preferredIndustries: parseJsonArray<string>(row.preferredIndustries, []),
    expectedSalaryMin: row.expectedSalaryMin,
    expectedSalaryMax: row.expectedSalaryMax,
    currency: row.currency,
    workArrangement: row.workArrangement,
    preferredLocation: row.preferredLocation,
    englishConfidence: row.englishConfidence,
    studyHoursPerDay: row.studyHoursPerDay,
    portfolioUrl: row.portfolioUrl,
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    professionalSummary: row.professionalSummary,
    onboardedAt: row.onboardedAt,
    aiConsent: row.aiConsent,
    aiConsentAt: row.aiConsentAt,
  };
}

/**
 * Requirements for a saved posting: prefer the stored JSON, but fall back to
 * re-parsing the description text when the JSON is missing or invalid.
 */
function requirementsFromPosting(
  posting: JobPostingRow,
  fallbackText: string | undefined
): ParsedJobRequirements {
  try {
    const raw: unknown = JSON.parse(posting.requirements);
    const zodResult = parsedJobRequirementsSchema.safeParse(raw);
    if (zodResult.success) return zodResult.data;
  } catch {
    // fall through to re-parsing the description
  }
  const source = (posting.description ?? "").trim() || fallbackText || "";
  return parseJobDescription(source);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsedBody = matchBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }
    const { text, jobPostingId, resumeId } = parsedBody.data;

    // 1. Parsed requirements: saved posting wins over pasted text.
    let parsed: ParsedJobRequirements;
    let posting: JobPostingRow | null = null;
    if (jobPostingId != null) {
      const [row] = await db.select().from(jobPosting).where(eq(jobPosting.id, jobPostingId)).limit(1);
      if (!row) {
        return NextResponse.json({ error: "Job posting not found" }, { status: 404 });
      }
      posting = row;
      parsed = requirementsFromPosting(row, text);
    } else {
      parsed = parseJobDescription(text as string);
    }

    // 2. Resume: the specified one, else the primary (latest updated as fallback).
    let resumeRow: typeof resume.$inferSelect | null = null;
    if (resumeId != null) {
      const [row] = await db.select().from(resume).where(eq(resume.id, resumeId)).limit(1);
      if (!row) {
        return NextResponse.json({ error: "Resume not found" }, { status: 404 });
      }
      resumeRow = row;
    } else {
      const [primary] = await db
        .select()
        .from(resume)
        .where(and(isNull(resume.archivedAt), eq(resume.isPrimary, true)))
        .limit(1);
      if (primary) {
        resumeRow = primary;
      } else {
        const [latest] = await db
          .select()
          .from(resume)
          .where(isNull(resume.archivedAt))
          .orderBy(desc(resume.updatedAt))
          .limit(1);
        resumeRow = latest ?? null;
      }
    }

    // 3. Profile (single row) + evidence + deterministic match.
    const [profileRow] = await db.select().from(userProfile).limit(1);
    const profileDto = profileRow ? toProfileDto(profileRow) : null;
    const resumeDoc = resumeRow ? parseResumeDocument(resumeRow.document) : null;
    const evidence = collectEvidence(profileDto, resumeDoc);
    const match = matchJob(parsed, evidence);

    // 4. Persist the report when we know which posting it belongs to.
    if (posting) {
      await db.insert(jobMatch).values({
        jobPostingId: posting.id,
        resumeId: resumeRow?.id ?? null,
        compatibility: match.compatibility,
        matched: JSON.stringify(
          [...match.required, ...match.preferred]
            .filter((r) => r.state === "demonstrated" || r.state === "self-reported")
            .map((r) => r.text)
        ),
        missing: JSON.stringify(match.missingRequired),
        analysis: JSON.stringify(match),
        engine: "deterministic",
      });
    }

    return NextResponse.json({ match, parsed });
  } catch (err) {
    return NextResponse.json({ error: `Failed to match job: ${String(err)}` }, { status: 500 });
  }
}
