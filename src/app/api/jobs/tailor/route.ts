import { NextRequest, NextResponse } from "next/server";
import { desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { jobPosting, resume, userProfile } from "@/db/schema";
import {
  collectEvidence,
  matchJob,
  parseJobDescription,
} from "@/lib/jobs/jd-parse";
import { parsedJobRequirementsSchema, type ParsedJobRequirements } from "@/types/job";
import { parseResumeDocument } from "@/types/resume";
import { tailorResume } from "@/lib/resume/tailor";
import { toResumeDto } from "@/lib/resume/dto";
import { parseJsonArray } from "@/lib/utils";
import type { ProfileDto } from "@/types/profile";

export const runtime = "nodejs";

const tailorSchema = z
  .object({
    text: z.string().min(50).max(30_000).optional(),
    jobPostingId: z.number().int().optional(),
    resumeId: z.number().int().optional(),
  })
  .refine((v) => v.text || v.jobPostingId, {
    message: "Provide job description text or a saved posting id",
  });

function profileDto(row: typeof userProfile.$inferSelect | undefined): ProfileDto | null {
  if (!row) return null;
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
 * Create a tailored COPY of a resume for a specific job (PROJECT_SPEC §9).
 * The master resume is never modified. Keywords are only surfaced when they
 * already exist in the user's own content — nothing is fabricated.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = tailorSchema.parse(body);

    // 1) Job requirements: from a saved posting or fresh text.
    let parsed: ParsedJobRequirements;
    let rawText = "";
    if (input.jobPostingId) {
      const [posting] = await db.select().from(jobPosting).where(eq(jobPosting.id, input.jobPostingId)).limit(1);
      if (!posting) return NextResponse.json({ error: "Saved posting not found" }, { status: 404 });
      rawText = posting.description ?? "";
      try {
        parsed = parsedJobRequirementsSchema.parse(JSON.parse(posting.requirements));
      } catch {
        parsed = parseJobDescription(rawText);
      }
    } else {
      rawText = input.text ?? "";
      parsed = parseJobDescription(rawText);
    }

    // 2) Resume: specified or primary/latest.
    const resumes = await db.select().from(resume).where(isNull(resume.archivedAt)).orderBy(desc(resume.updatedAt));
    const source =
      (input.resumeId ? resumes.find((r) => r.id === input.resumeId) : undefined) ??
      resumes.find((r) => r.isPrimary) ??
      resumes[0];
    if (!source) return NextResponse.json({ error: "No resume found to tailor" }, { status: 404 });

    // 3) Match + tailor.
    const [profileRow] = await db.select().from(userProfile).limit(1);
    const master = parseResumeDocument(source.document);
    const evidence = collectEvidence(profileDto(profileRow), master);
    const match = matchJob(parsed, evidence);
    const jobKeywords = [
      ...parsed.requiredSkills.map((r) => r.text),
      ...parsed.preferredSkills.map((r) => r.text),
    ].slice(0, 25);

    const tailored = tailorResume(master, {
      jobTitle: parsed.jobTitle,
      companyName: parsed.company,
      match,
      jobKeywords,
    });

    // 4) Save as a NEW resume (master untouched).
    const [saved] = await db
      .insert(resume)
      .values({
        title: tailored.title,
        targetRole: parsed.jobTitle,
        document: JSON.stringify(tailored.document),
        isPrimary: false,
        importedFrom: "tailored",
      })
      .returning();

    return NextResponse.json({
      resume: toResumeDto(saved),
      notes: tailored.notes,
      compatibility: match.compatibility,
      masterResumeId: source.id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Tailoring failed: ${message}` }, { status: 400 });
  }
}
