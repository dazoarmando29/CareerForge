/** User profile & onboarding input schemas (spec §3). */
import { z } from "zod";

export const employmentStatuses = [
  "employed",
  "unemployed",
  "student",
  "freelancer",
  "career-shifter",
] as const;

export const workArrangements = ["on-site", "hybrid", "remote", "flexible"] as const;

export const profileInputSchema = z.object({
  fullName: z.string().max(200).optional(),
  email: z.union([z.string().email(), z.literal("")]).optional(),
  phone: z.string().max(60).optional(),
  location: z.string().max(200).optional(),
  educationLevel: z.string().max(200).optional(),
  courseDegree: z.string().max(200).optional(),
  graduationDate: z.string().max(20).optional(),
  workExperienceYears: z.number().min(0).max(60).nullable().optional(),
  internships: z.array(z.string().max(300)).optional(),
  employmentHistory: z.array(z.string().max(300)).optional(),
  employmentStatus: z.enum(employmentStatuses).nullable().optional(),
  employmentGapMonths: z.number().int().min(0).max(600).nullable().optional(),
  technicalSkills: z.array(z.string().max(120)).optional(),
  softSkills: z.array(z.string().max(120)).optional(),
  certifications: z.array(z.string().max(200)).optional(),
  personalProjects: z.array(z.string().max(300)).optional(),
  preferredRoles: z.array(z.string().max(120)).optional(),
  preferredIndustries: z.array(z.string().max(120)).optional(),
  expectedSalaryMin: z.number().int().min(0).max(10_000_000).nullable().optional(),
  expectedSalaryMax: z.number().int().min(0).max(10_000_000).nullable().optional(),
  currency: z.string().max(10).optional(),
  workArrangement: z.enum(workArrangements).nullable().optional(),
  preferredLocation: z.string().max(200).optional(),
  englishConfidence: z.number().int().min(1).max(5).nullable().optional(),
  studyHoursPerDay: z.number().min(0).max(24).nullable().optional(),
  portfolioUrl: z.union([z.string().url(), z.literal("")]).optional(),
  githubUrl: z.union([z.string().url(), z.literal("")]).optional(),
  linkedinUrl: z.union([z.string().url(), z.literal("")]).optional(),
  professionalSummary: z.string().max(3000).optional(),
  aiConsent: z.boolean().optional(),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

/** JSON-string columns that map to arrays in the API shape. */
export const PROFILE_JSON_FIELDS = [
  "internships",
  "employmentHistory",
  "technicalSkills",
  "softSkills",
  "certifications",
  "personalProjects",
  "preferredRoles",
  "preferredIndustries",
] as const;

export interface ProfileDto {
  id: number;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  educationLevel: string | null;
  courseDegree: string | null;
  graduationDate: string | null;
  workExperienceYears: number | null;
  internships: string[];
  employmentHistory: string[];
  employmentStatus: string | null;
  employmentGapMonths: number | null;
  technicalSkills: string[];
  softSkills: string[];
  certifications: string[];
  personalProjects: string[];
  preferredRoles: string[];
  preferredIndustries: string[];
  expectedSalaryMin: number | null;
  expectedSalaryMax: number | null;
  currency: string;
  workArrangement: string | null;
  preferredLocation: string | null;
  englishConfidence: number | null;
  studyHoursPerDay: number | null;
  portfolioUrl: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  professionalSummary: string | null;
  onboardedAt: number | null;
  aiConsent: boolean;
  aiConsentAt: number | null;
}
