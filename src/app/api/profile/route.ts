import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userProfile } from "@/db/schema";
import { profileInputSchema, PROFILE_JSON_FIELDS, type ProfileDto } from "@/types/profile";
import { parseJsonArray } from "@/lib/utils";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

function toDto(row: typeof userProfile.$inferSelect): ProfileDto {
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

export async function GET() {
  try {
    const [row] = await db.select().from(userProfile).limit(1);
    if (!row) return NextResponse.json({ profile: null });
    return NextResponse.json({ profile: toDto(row) });
  } catch (err) {
    return NextResponse.json({ error: `Failed to load profile: ${String(err)}` }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = profileInputSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
        { status: 400 }
      );
    }
    const input = parsed.data;

    // Convert array fields to JSON text for storage.
    const values: Record<string, unknown> = { updatedAt: Date.now() };
    for (const [key, value] of Object.entries(input)) {
      if (value === undefined) continue;
      if ((PROFILE_JSON_FIELDS as readonly string[]).includes(key)) {
        values[key] = JSON.stringify(value);
      } else {
        values[key] = value === "" ? null : value;
      }
    }
    if (input.aiConsent) {
      values.aiConsentAt = Date.now();
    }

    const [existing] = await db.select().from(userProfile).limit(1);
    let row;
    if (existing) {
      [row] = await db.update(userProfile).set(values).where(eq(userProfile.id, existing.id)).returning();
    } else {
      [row] = await db.insert(userProfile).values(values as never).returning();
    }
    return NextResponse.json({ profile: toDto(row) });
  } catch (err) {
    return NextResponse.json({ error: `Failed to save profile: ${String(err)}` }, { status: 500 });
  }
}
