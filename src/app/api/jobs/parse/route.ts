/**
 * POST /api/jobs/parse — parse a pasted job description (PROJECT_SPEC §9).
 * Deterministic extraction via parseJobDescription; optionally saves the posting
 * to the jobPosting table. Returns a best-effort match against the user's
 * primary resume + profile when anything is on file (null otherwise) — the
 * dedicated matching endpoint is /api/jobs/match.
 */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { desc, isNull } from "drizzle-orm";
import { db } from "@/db";
import { jobPosting, resume, userProfile } from "@/db/schema";
import {
  collectEvidence,
  matchJob,
  parseJobDescription,
  type JobMatchReport,
} from "@/lib/jobs/jd-parse";
import type { ParsedJobRequirements } from "@/types/job";
import type { ProfileDto } from "@/types/profile";
import { parseResumeDocument } from "@/types/resume";
import { parseJsonArray } from "@/lib/utils";

const parseBodySchema = z.object({
  text: z
    .string()
    .min(50, "Job description must be at least 50 characters")
    .max(30_000, "Job description is too long (max 30,000 characters)"),
  save: z.boolean().optional(),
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

/** Best-effort match against the primary resume + profile; null when nothing is on file. */
async function matchAgainstProfile(parsed: ParsedJobRequirements): Promise<JobMatchReport | null> {
  const [profileRow] = await db.select().from(userProfile).limit(1);
  const [resumeRow] = await db
    .select()
    .from(resume)
    .where(isNull(resume.archivedAt))
    .orderBy(desc(resume.isPrimary), desc(resume.updatedAt))
    .limit(1);
  if (!profileRow && !resumeRow) return null;
  const profileDto = profileRow ? toProfileDto(profileRow) : null;
  const resumeDoc = resumeRow ? parseResumeDocument(resumeRow.document) : null;
  return matchJob(parsed, collectEvidence(profileDto, resumeDoc));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    const parsedBody = parseBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }
    const { text, save } = parsedBody.data;

    const parsed = parseJobDescription(text);

    // Matching is a bonus on this endpoint; /api/jobs/match reports errors explicitly.
    let match: JobMatchReport | null = null;
    try {
      match = await matchAgainstProfile(parsed);
    } catch {
      match = null;
    }

    let jobPostingId: number | undefined;
    if (save) {
      const [row] = await db
        .insert(jobPosting)
        .values({
          title: parsed.jobTitle ?? "Untitled posting",
          companyName: parsed.company ?? "Unknown company",
          source: "manual",
          description: text,
          requirements: JSON.stringify(parsed),
          location: parsed.location,
          workArrangement: parsed.workArrangement,
          salaryMin: parsed.salaryMin,
          salaryMax: parsed.salaryMax,
          salaryCurrency: parsed.salaryCurrency ?? "PHP",
          postedAt: null,
        })
        .returning({ id: jobPosting.id });
      jobPostingId = row.id;
    }

    return NextResponse.json({
      parsed,
      match,
      ...(jobPostingId != null ? { jobPostingId } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to parse job description: ${String(err)}` },
      { status: 500 }
    );
  }
}
