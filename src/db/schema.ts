/**
 * CareerForge AI — Drizzle ORM schema (SQLite, PostgreSQL-portable conventions).
 * Single source of truth for the relational model described in PROJECT_SPEC §31.
 *
 * Conventions:
 * - Every table has createdAt/updatedAt (unix ms) maintained by the application layer.
 * - Flexible nested payloads are JSON text columns validated with Zod in src/types.
 * - Owned children cascade on delete; JobApplication is soft-deletable (archivedAt).
 */
import { relations } from "drizzle-orm";
import {
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

const now = () => Date.now();

/** Shared timestamp columns. */
const timestamps = {
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
  updatedAt: integer("updatedAt").$defaultFn(now).notNull(),
};

// ============================================================================
// User & career profile
// ============================================================================

export const userProfile = sqliteTable("userProfile", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  fullName: text("fullName"),
  email: text("email"),
  phone: text("phone"),
  location: text("location"),
  // Education & experience
  educationLevel: text("educationLevel"), // e.g. "BS Information Technology"
  courseDegree: text("courseDegree"),
  graduationDate: text("graduationDate"), // YYYY-MM or YYYY
  workExperienceYears: real("workExperienceYears"),
  internships: text("internships"), // JSON ResumeBullet-like array
  employmentHistory: text("employmentHistory"), // JSON array
  employmentStatus: text("employmentStatus"), // employed | unemployed | student | freelancer
  employmentGapMonths: integer("employmentGapMonths"),
  // Skills (JSON arrays of strings unless noted)
  technicalSkills: text("technicalSkills").notNull().default("[]"),
  softSkills: text("softSkills").notNull().default("[]"),
  certifications: text("certifications").notNull().default("[]"),
  personalProjects: text("personalProjects").notNull().default("[]"),
  // Preferences
  preferredRoles: text("preferredRoles").notNull().default("[]"),
  preferredIndustries: text("preferredIndustries").notNull().default("[]"),
  expectedSalaryMin: integer("expectedSalaryMin"),
  expectedSalaryMax: integer("expectedSalaryMax"),
  currency: text("currency").notNull().default("PHP"),
  workArrangement: text("workArrangement"), // on-site | hybrid | remote | flexible
  preferredLocation: text("preferredLocation"),
  englishConfidence: integer("englishConfidence"), // 1..5 self-reported
  studyHoursPerDay: real("studyHoursPerDay"),
  // Links & summary
  portfolioUrl: text("portfolioUrl"),
  githubUrl: text("githubUrl"),
  linkedinUrl: text("linkedinUrl"),
  professionalSummary: text("professionalSummary"),
  // Consent & onboarding
  onboardedAt: integer("onboardedAt"),
  aiConsent: integer("aiConsent", { mode: "boolean" }).notNull().default(false),
  aiConsentAt: integer("aiConsentAt"),
  ...timestamps,
});

export const careerGoal = sqliteTable("careerGoal", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  targetRole: text("targetRole").notNull(),
  targetIndustry: text("targetIndustry"),
  timeframeDays: integer("timeframeDays"),
  priority: integer("priority").notNull().default(1),
  notes: text("notes"),
  status: text("status").notNull().default("active"), // active | paused | achieved
  ...timestamps,
});

export const skill = sqliteTable("skill", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("general"), // technical | soft | tool | language
  ...timestamps,
}, (t) => ({
  nameCat: uniqueIndex("skill_name_category_uq").on(t.name, t.category),
}));

export const skillAssessment = sqliteTable("skillAssessment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  skillId: integer("skillId").notNull().references(() => skill.id, { onDelete: "cascade" }),
  level: integer("level").notNull().default(0), // 0..5
  source: text("source").notNull().default("self-report"), // self-report | assessment | resume
  evidence: text("evidence"),
  assessedAt: integer("assessedAt").$defaultFn(now).notNull(),
  ...timestamps,
});

// ============================================================================
// Resumes
// ============================================================================

export const resume = sqliteTable("resume", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull().default("My Resume"),
  targetRole: text("targetRole"),
  document: text("document").notNull(), // JSON ResumeDocument (Zod-validated)
  isPrimary: integer("isPrimary", { mode: "boolean" }).notNull().default(false),
  importedFrom: text("importedFrom"), // pdf | docx | txt | rtf | paste | blank
  originalText: text("originalText"), // raw extracted text for the correction view
  archivedAt: integer("archivedAt"),
  ...timestamps,
});

export const resumeVersion = sqliteTable("resumeVersion", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  resumeId: integer("resumeId").notNull().references(() => resume.id, { onDelete: "cascade" }),
  label: text("label").notNull().default("Snapshot"),
  document: text("document").notNull(),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

export const resumeTemplate = sqliteTable("resumeTemplate", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull().unique(), // matches src/lib/resume/templates.ts
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"), // ats | modern | role-specific | minimalist | corporate
  columns: integer("columns").notNull().default(1),
  atsFriendly: integer("atsFriendly", { mode: "boolean" }).notNull().default(true),
  builtin: integer("builtin", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

export const resumeAnalysis = sqliteTable("resumeAnalysis", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  resumeId: integer("resumeId").notNull().references(() => resume.id, { onDelete: "cascade" }),
  engine: text("engine").notNull().default("deterministic"), // deterministic | ai | deterministic+ai
  overallScore: integer("overallScore").notNull().default(0),
  categories: text("categories").notNull().default("[]"), // JSON CategoryScore[]
  issues: text("issues").notNull().default("[]"), // JSON Issue[]
  jobDescriptionText: text("jobDescriptionText"),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

// ============================================================================
// Companies & research
// ============================================================================

export const company = sqliteTable("company", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  website: text("website"),
  careersPage: text("careersPage"),
  linkedinUrl: text("linkedinUrl"),
  industry: text("industry"),
  size: text("size"),
  locations: text("locations"),
  notes: text("notes"),
  ...timestamps,
});

export const companyResearch = sqliteTable("companyResearch", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("companyId").notNull().references(() => company.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("draft"), // draft | complete | stale
  report: text("report").notNull().default("{}"), // JSON ResearchReport
  provider: text("provider"), // search + ai provider used
  researchedAt: integer("researchedAt").$defaultFn(now).notNull(),
  ...timestamps,
});

export const researchSource = sqliteTable("researchSource", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  researchId: integer("researchId").notNull().references(() => companyResearch.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  title: text("title"),
  publishedAt: text("publishedAt"),
  confidence: text("confidence").notNull().default("medium"), // high | medium | low
  snippet: text("snippet"),
  verified: integer("verified", { mode: "boolean" }).notNull().default(false),
});

// ============================================================================
// Jobs
// ============================================================================

export const jobPosting = sqliteTable("jobPosting", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  companyName: text("companyName").notNull(),
  companyId: integer("companyId").references(() => company.id, { onDelete: "set null" }),
  source: text("source").notNull().default("manual"), // manual | jobstreet | indeed | kalibrr | linkedin | philjobnet | other
  url: text("url"),
  location: text("location"),
  workArrangement: text("workArrangement"),
  salaryMin: integer("salaryMin"),
  salaryMax: integer("salaryMax"),
  salaryCurrency: text("salaryCurrency").notNull().default("PHP"),
  description: text("description"),
  requirements: text("requirements").notNull().default("{}"), // JSON ParsedJobRequirements
  safetyFlags: text("safetyFlags").notNull().default("[]"), // JSON SafetyFlag[]
  postedAt: text("postedAt"),
  importedAt: integer("importedAt").$defaultFn(now).notNull(),
  ...timestamps,
});

export const jobMatch = sqliteTable("jobMatch", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  jobPostingId: integer("jobPostingId").notNull().references(() => jobPosting.id, { onDelete: "cascade" }),
  resumeId: integer("resumeId").references(() => resume.id, { onDelete: "set null" }),
  compatibility: integer("compatibility").notNull().default(0), // 0..100
  matched: text("matched").notNull().default("[]"),
  missing: text("missing").notNull().default("[]"),
  analysis: text("analysis").notNull().default("{}"), // JSON JobMatchReport
  engine: text("engine").notNull().default("deterministic"),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

export const jobApplication = sqliteTable("jobApplication", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyName: text("companyName").notNull(),
  jobTitle: text("jobTitle").notNull(),
  postingUrl: text("postingUrl"),
  jobPostingId: integer("jobPostingId").references(() => jobPosting.id, { onDelete: "set null" }),
  appliedAt: integer("appliedAt"),
  contactName: text("contactName"),
  contactEmail: text("contactEmail"),
  resumeVersionLabel: text("resumeVersionLabel"),
  resumeId: integer("resumeId").references(() => resume.id, { onDelete: "set null" }),
  coverLetter: text("coverLetter"),
  salaryRange: text("salaryRange"),
  workArrangement: text("workArrangement"),
  status: text("status").notNull().default("Interested"),
  interviewAt: integer("interviewAt"),
  followUpAt: integer("followUpAt"),
  notes: text("notes"),
  feedback: text("feedback"),
  rejectionReason: text("rejectionReason"),
  labels: text("labels").notNull().default("[]"), // JSON array of user-defined tag strings
  archivedAt: integer("archivedAt"),
  ...timestamps,
}, (t) => ({
  companyTitleIdx: index("jobApplication_company_title_idx").on(t.companyName, t.jobTitle),
}));

// ============================================================================
// Interviews
// ============================================================================

export const interview = sqliteTable("interview", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  applicationId: integer("applicationId").references(() => jobApplication.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("technical"), // hr | recruiter | behavioral | situational | technical | hiring-manager | panel | final | culture-fit | salary
  scheduledAt: integer("scheduledAt"),
  location: text("location"),
  format: text("format"), // on-site | video | phone
  notes: text("notes"),
  ...timestamps,
});

export const interviewSession = sqliteTable("interviewSession", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  interviewType: text("interviewType").notNull().default("behavioral"),
  mode: text("mode").notNull().default("text"), // text | voice
  difficulty: text("difficulty").notNull().default("standard"), // coaching | standard | strict
  companyId: integer("companyId").references(() => company.id, { onDelete: "set null" }),
  jobPostingId: integer("jobPostingId").references(() => jobPosting.id, { onDelete: "set null" }),
  status: text("status").notNull().default("in-progress"), // in-progress | completed | abandoned
  startedAt: integer("startedAt").$defaultFn(now).notNull(),
  endedAt: integer("endedAt"),
  ...timestamps,
});

export const interviewQuestion = sqliteTable("interviewQuestion", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: integer("sessionId").references(() => interviewSession.id, { onDelete: "cascade" }),
  category: text("category").notNull().default("general"),
  questionText: text("questionText").notNull(),
  source: text("source").notNull().default("bank"), // bank | ai | reported
  whyAsked: text("whyAsked"),
  evaluating: text("evaluating"),
  answerStructure: text("answerStructure"),
  difficulty: text("difficulty").notNull().default("standard"),
  orderIndex: integer("orderIndex").notNull().default(0),
  ...timestamps,
});

export const interviewAnswer = sqliteTable("interviewAnswer", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  questionId: integer("questionId").notNull().references(() => interviewQuestion.id, { onDelete: "cascade" }),
  sessionId: integer("sessionId").references(() => interviewSession.id, { onDelete: "cascade" }),
  userAnswer: text("userAnswer").notNull(),
  improvedAnswer: text("improvedAnswer"),
  durationSec: integer("durationSec"),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

export const interviewFeedback = sqliteTable("interviewFeedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: integer("sessionId").notNull().references(() => interviewSession.id, { onDelete: "cascade" }),
  overallScore: integer("overallScore").notNull().default(0),
  scores: text("scores").notNull().default("{}"), // JSON { relevance, clarity, ... }
  strongest: text("strongest").notNull().default("[]"),
  weakest: text("weakest").notNull().default("[]"),
  recommendations: text("recommendations").notNull().default("[]"),
  engine: text("engine").notNull().default("deterministic"),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

// ============================================================================
// Technical assessments & coding
// ============================================================================

export const technicalAssessment = sqliteTable("technicalAssessment", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  track: text("track").notNull(), // it-support | software-dev | qa | data-analysis | networking-security | general-aptitude
  title: text("title").notNull(),
  description: text("description"),
  difficulty: text("difficulty").notNull().default("beginner"), // beginner | intermediate | advanced
  timeLimitMin: integer("timeLimitMin"),
  builtin: integer("builtin", { mode: "boolean" }).notNull().default(true),
  ...timestamps,
});

export const assessmentQuestion = sqliteTable("assessmentQuestion", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assessmentId: integer("assessmentId").notNull().references(() => technicalAssessment.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("mcq"), // mcq | written | scenario | debug | code | sql
  topic: text("topic"),
  prompt: text("prompt").notNull(),
  options: text("options").notNull().default("[]"), // JSON array for mcq
  correctAnswer: text("correctAnswer"), // objective key where possible
  explanation: text("explanation"),
  difficulty: text("difficulty").notNull().default("beginner"),
  orderIndex: integer("orderIndex").notNull().default(0),
  ...timestamps,
});

export const assessmentAttempt = sqliteTable("assessmentAttempt", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  assessmentId: integer("assessmentId").notNull().references(() => technicalAssessment.id, { onDelete: "cascade" }),
  score: integer("score").notNull().default(0),
  maxScore: integer("maxScore").notNull().default(0),
  answers: text("answers").notNull().default("[]"), // JSON graded answers (revision bank source)
  startedAt: integer("startedAt").$defaultFn(now).notNull(),
  completedAt: integer("completedAt"),
  durationSec: integer("durationSec"),
  ...timestamps,
});

export const codingChallenge = sqliteTable("codingChallenge", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  language: text("language").notNull().default("javascript"), // javascript | sql
  difficulty: text("difficulty").notNull().default("easy"),
  starterCode: text("starterCode"),
  testCases: text("testCases").notNull().default("[]"), // JSON deterministic tests
  hints: text("hints").notNull().default("[]"),
  solution: text("solution"),
  ...timestamps,
});

export const codingSubmission = sqliteTable("codingSubmission", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  challengeId: integer("challengeId").notNull().references(() => codingChallenge.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  passed: integer("passed", { mode: "boolean" }).notNull().default(false),
  results: text("results").notNull().default("[]"), // JSON per-test results
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

// ============================================================================
// Learning & flashcards
// ============================================================================

export const learningRoadmap = sqliteTable("learningRoadmap", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  planType: text("planType").notNull().default("30"), // 7 | 14 | 30 | 60 | 90 | custom
  targetRole: text("targetRole"),
  status: text("status").notNull().default("active"), // active | completed | paused
  startDate: text("startDate"),
  endDate: text("endDate"),
  ...timestamps,
});

export const learningTask = sqliteTable("learningTask", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roadmapId: integer("roadmapId").notNull().references(() => learningRoadmap.id, { onDelete: "cascade" }),
  day: integer("day").notNull().default(1),
  title: text("title").notNull(),
  objective: text("objective"),
  explanation: text("explanation"),
  resources: text("resources").notNull().default("[]"), // JSON [{title,url,free}]
  exercise: text("exercise"),
  knowledgeCheck: text("knowledgeCheck"),
  estimatedMinutes: integer("estimatedMinutes").notNull().default(30),
  status: text("status").notNull().default("pending"), // pending | in-progress | done | skipped
  completedAt: integer("completedAt"),
  ...timestamps,
});

export const flashcard = sqliteTable("flashcard", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  deck: text("deck").notNull().default("General"),
  front: text("front").notNull(),
  back: text("back").notNull(),
  status: text("status").notNull().default("needs-practice"), // difficult | needs-practice | familiar | mastered
  bookmarked: integer("bookmarked", { mode: "boolean" }).notNull().default(false),
  dueAt: integer("dueAt").$defaultFn(now).notNull(),
  intervalDays: integer("intervalDays").notNull().default(0),
  ease: real("ease").notNull().default(2.5),
  reviewCount: integer("reviewCount").notNull().default(0),
  ...timestamps,
});

// ============================================================================
// Portfolio & documents
// ============================================================================

export const portfolioProject = sqliteTable("portfolioProject", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  objective: text("objective"),
  targetRole: text("targetRole"),
  skills: text("skills").notNull().default("[]"),
  requirements: text("requirements").notNull().default("[]"),
  stack: text("stack"),
  difficulty: text("difficulty").notNull().default("beginner"),
  milestones: text("milestones").notNull().default("[]"),
  testingRequirements: text("testingRequirements"),
  readmeOutline: text("readmeOutline"),
  resumeBullets: text("resumeBullets").notNull().default("[]"),
  interviewQuestions: text("interviewQuestions").notNull().default("[]"),
  links: text("links").notNull().default("[]"),
  screenshots: text("screenshots").notNull().default("[]"),
  progress: integer("progress").notNull().default(0), // 0..100
  status: text("status").notNull().default("planned"), // planned | in-progress | completed
  ...timestamps,
});

export const generatedDocument = sqliteTable("generatedDocument", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // cover-letter | email | linkedin | bio | ...
  title: text("title").notNull(),
  content: text("content").notNull(),
  metadata: text("metadata").notNull().default("{}"),
  ...timestamps,
});

// ============================================================================
// Reminders, AI usage, settings, cache
// ============================================================================

export const reminder = sqliteTable("reminder", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull().default("custom"), // interview | follow-up | study | custom
  title: text("title").notNull(),
  dueAt: integer("dueAt").notNull(),
  relatedType: text("relatedType"), // application | interview | task
  relatedId: integer("relatedId"),
  status: text("status").notNull().default("pending"), // pending | done | dismissed
  notes: text("notes"),
  ...timestamps,
});

export const aiUsageRecord = sqliteTable("aiUsageRecord", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull(),
  model: text("model"),
  feature: text("feature").notNull(), // resume-analysis | rewrite | research | ...
  promptTokens: integer("promptTokens").notNull().default(0),
  completionTokens: integer("completionTokens").notNull().default(0),
  costUsd: real("costUsd").notNull().default(0),
  durationMs: integer("durationMs").notNull().default(0),
  status: text("status").notNull().default("ok"), // ok | error | cached
  error: text("error"),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

export const aiCache = sqliteTable("aiCache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cacheKey: text("cacheKey").notNull().unique(),
  feature: text("feature").notNull(),
  payload: text("payload").notNull(),
  expiresAt: integer("expiresAt").notNull(),
  createdAt: integer("createdAt").$defaultFn(now).notNull(),
});

export const userSettings = sqliteTable("userSettings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  theme: text("theme").notNull().default("light"), // light | dark | system
  language: text("language").notNull().default("en"), // en | fil | taglish
  redactContactInfo: integer("redactContactInfo", { mode: "boolean" }).notNull().default(true),
  aiModelOverride: text("aiModelOverride"),
  monthlyBudgetUsd: real("monthlyBudgetUsd").notNull().default(5),
  demoMode: integer("demoMode", { mode: "boolean" }).notNull().default(false),
  updatedAt: integer("updatedAt").$defaultFn(now).notNull(),
});

// ============================================================================
// Relations (for drizzle relational queries)
// ============================================================================

export const resumeRelations = relations(resume, ({ many }) => ({
  versions: many(resumeVersion),
  analyses: many(resumeAnalysis),
}));

export const resumeVersionRelations = relations(resumeVersion, ({ one }) => ({
  resume: one(resume, { fields: [resumeVersion.resumeId], references: [resume.id] }),
}));

export const resumeAnalysisRelations = relations(resumeAnalysis, ({ one }) => ({
  resume: one(resume, { fields: [resumeAnalysis.resumeId], references: [resume.id] }),
}));

export const companyResearchRelations = relations(companyResearch, ({ one, many }) => ({
  company: one(company, { fields: [companyResearch.companyId], references: [company.id] }),
  sources: many(researchSource),
}));

export const researchSourceRelations = relations(researchSource, ({ one }) => ({
  research: one(companyResearch, { fields: [researchSource.researchId], references: [companyResearch.id] }),
}));

export const jobApplicationRelations = relations(jobApplication, ({ one, many }) => ({
  jobPosting: one(jobPosting, { fields: [jobApplication.jobPostingId], references: [jobPosting.id] }),
  interviews: many(interview),
}));

export const interviewSessionRelations = relations(interviewSession, ({ many }) => ({
  questions: many(interviewQuestion),
}));

export const interviewQuestionRelations = relations(interviewQuestion, ({ one, many }) => ({
  session: one(interviewSession, { fields: [interviewQuestion.sessionId], references: [interviewSession.id] }),
  answers: many(interviewAnswer),
}));

export const assessmentAttemptRelations = relations(assessmentAttempt, ({ one }) => ({
  assessment: one(technicalAssessment, { fields: [assessmentAttempt.assessmentId], references: [technicalAssessment.id] }),
}));

export const learningRoadmapRelations = relations(learningRoadmap, ({ many }) => ({
  tasks: many(learningTask),
}));

export const learningTaskRelations = relations(learningTask, ({ one }) => ({
  roadmap: one(learningRoadmap, { fields: [learningTask.roadmapId], references: [learningRoadmap.id] }),
}));

// Re-export for convenience
export type UserProfileRow = typeof userProfile.$inferSelect;
export type ResumeRow = typeof resume.$inferSelect;
export type ResumeVersionRow = typeof resumeVersion.$inferSelect;
export type ResumeAnalysisRow = typeof resumeAnalysis.$inferSelect;
export type JobApplicationRow = typeof jobApplication.$inferSelect;
export type JobPostingRow = typeof jobPosting.$inferSelect;
export type InterviewSessionRow = typeof interviewSession.$inferSelect;
export type FlashcardRow = typeof flashcard.$inferSelect;
export type LearningRoadmapRow = typeof learningRoadmap.$inferSelect;
export type LearningTaskRow = typeof learningTask.$inferSelect;
export type PortfolioProjectRow = typeof portfolioProject.$inferSelect;
export type GeneratedDocumentRow = typeof generatedDocument.$inferSelect;
export type ReminderRow = typeof reminder.$inferSelect;
export type AiUsageRecordRow = typeof aiUsageRecord.$inferSelect;
export type UserSettingsRow = typeof userSettings.$inferSelect;
