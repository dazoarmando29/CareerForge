/** Job application tracker + job description matching models. */
import { z } from "zod";

// Spec §20 status list — order matters (used for the Kanban board and funnel).
export const JOB_STATUSES = [
  "Interested",
  "Preparing Application",
  "Applied",
  "Recruiter Screening",
  "Assessment Scheduled",
  "Technical Interview",
  "Final Interview",
  "Waiting for Response",
  "Offer Received",
  "Rejected",
  "Withdrawn",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

/** Statuses that count as "active" in pipeline analytics. */
export const ACTIVE_STATUSES: JobStatus[] = [
  "Interested",
  "Preparing Application",
  "Applied",
  "Recruiter Screening",
  "Assessment Scheduled",
  "Technical Interview",
  "Final Interview",
  "Waiting for Response",
  "Offer Received",
];

export const jobApplicationInputSchema = z.object({
  companyName: z.string().min(1, "Company name is required").max(200),
  jobTitle: z.string().min(1, "Job title is required").max(200),
  postingUrl: z.string().url().or(z.literal("")).nullable().default(""),
  appliedAt: z.number().nullable().default(null),
  contactName: z.string().max(200).nullable().default(null),
  contactEmail: z.string().email().or(z.literal("")).nullable().default(null),
  resumeVersionLabel: z.string().max(200).nullable().default(null),
  resumeId: z.number().nullable().default(null),
  coverLetter: z.string().nullable().default(null),
  salaryRange: z.string().max(120).nullable().default(null),
  workArrangement: z.string().max(60).nullable().default(null),
  status: z.enum(JOB_STATUSES).default("Interested"),
  interviewAt: z.number().nullable().default(null),
  followUpAt: z.number().nullable().default(null),
  notes: z.string().nullable().default(null),
  feedback: z.string().nullable().default(null),
  rejectionReason: z.string().nullable().default(null),
  // User-defined tag strings (stored as a JSON array in a text column).
  labels: z.array(z.string().max(40)).max(10).optional(),
});

export type JobApplicationInput = z.infer<typeof jobApplicationInputSchema>;

// ---------------------------------------------------------------------------
// Job description parsing / matching (used from Phase 2, defined now so the
// schema is complete — PROJECT_SPEC §31).
// ---------------------------------------------------------------------------

export const requirementStateSchema = z.enum([
  "demonstrated", // backed by assessment results or documented work
  "self-reported", // present in profile/resume but not independently verified
  "partial", // related skill exists but not an exact match
  "missing",
  "unknown",
]);
export type RequirementState = z.infer<typeof requirementStateSchema>;

export const jobRequirementSchema = z.object({
  text: z.string(),
  kind: z.enum(["required", "preferred"]),
  category: z.string().default("general"), // skill | experience | education | certification | soft-skill
  state: requirementStateSchema.default("unknown"),
  matchedEvidence: z.string().nullable().default(null),
});
export type JobRequirement = z.infer<typeof jobRequirementSchema>;

export const parsedJobRequirementsSchema = z.object({
  jobTitle: z.string().nullable().default(null),
  company: z.string().nullable().default(null),
  responsibilities: z.array(z.string()).default([]),
  requiredSkills: z.array(jobRequirementSchema).default([]),
  preferredSkills: z.array(jobRequirementSchema).default([]),
  experienceYears: z.number().nullable().default(null),
  education: z.string().nullable().default(null),
  certifications: z.array(z.string()).default([]),
  workArrangement: z.string().nullable().default(null),
  location: z.string().nullable().default(null),
  salaryMin: z.number().nullable().default(null),
  salaryMax: z.number().nullable().default(null),
  salaryCurrency: z.string().nullable().default(null),
});
export type ParsedJobRequirements = z.infer<typeof parsedJobRequirementsSchema>;
