CREATE TABLE `aiCache` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cacheKey` text NOT NULL,
	`feature` text NOT NULL,
	`payload` text NOT NULL,
	`expiresAt` integer NOT NULL,
	`createdAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `aiCache_cacheKey_unique` ON `aiCache` (`cacheKey`);--> statement-breakpoint
CREATE TABLE `aiUsageRecord` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`provider` text NOT NULL,
	`model` text,
	`feature` text NOT NULL,
	`promptTokens` integer DEFAULT 0 NOT NULL,
	`completionTokens` integer DEFAULT 0 NOT NULL,
	`costUsd` real DEFAULT 0 NOT NULL,
	`durationMs` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'ok' NOT NULL,
	`error` text,
	`createdAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `assessmentAttempt` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`assessmentId` integer NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`maxScore` integer DEFAULT 0 NOT NULL,
	`answers` text DEFAULT '[]' NOT NULL,
	`startedAt` integer NOT NULL,
	`completedAt` integer,
	`durationSec` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`assessmentId`) REFERENCES `technicalAssessment`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `assessmentQuestion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`assessmentId` integer NOT NULL,
	`type` text DEFAULT 'mcq' NOT NULL,
	`topic` text,
	`prompt` text NOT NULL,
	`options` text DEFAULT '[]' NOT NULL,
	`correctAnswer` text,
	`explanation` text,
	`difficulty` text DEFAULT 'beginner' NOT NULL,
	`orderIndex` integer DEFAULT 0 NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`assessmentId`) REFERENCES `technicalAssessment`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `careerGoal` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`targetRole` text NOT NULL,
	`targetIndustry` text,
	`timeframeDays` integer,
	`priority` integer DEFAULT 1 NOT NULL,
	`notes` text,
	`status` text DEFAULT 'active' NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `codingChallenge` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`language` text DEFAULT 'javascript' NOT NULL,
	`difficulty` text DEFAULT 'easy' NOT NULL,
	`starterCode` text,
	`testCases` text DEFAULT '[]' NOT NULL,
	`hints` text DEFAULT '[]' NOT NULL,
	`solution` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `codingSubmission` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`challengeId` integer NOT NULL,
	`code` text NOT NULL,
	`passed` integer DEFAULT false NOT NULL,
	`results` text DEFAULT '[]' NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`challengeId`) REFERENCES `codingChallenge`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `company` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`website` text,
	`careersPage` text,
	`linkedinUrl` text,
	`industry` text,
	`size` text,
	`locations` text,
	`notes` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `companyResearch` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`companyId` integer NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`report` text DEFAULT '{}' NOT NULL,
	`provider` text,
	`researchedAt` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `flashcard` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`deck` text DEFAULT 'General' NOT NULL,
	`front` text NOT NULL,
	`back` text NOT NULL,
	`status` text DEFAULT 'needs-practice' NOT NULL,
	`bookmarked` integer DEFAULT false NOT NULL,
	`dueAt` integer NOT NULL,
	`intervalDays` integer DEFAULT 0 NOT NULL,
	`ease` real DEFAULT 2.5 NOT NULL,
	`reviewCount` integer DEFAULT 0 NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `generatedDocument` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`metadata` text DEFAULT '{}' NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `interview` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`applicationId` integer,
	`type` text DEFAULT 'technical' NOT NULL,
	`scheduledAt` integer,
	`location` text,
	`format` text,
	`notes` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`applicationId`) REFERENCES `jobApplication`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviewAnswer` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`questionId` integer NOT NULL,
	`sessionId` integer,
	`userAnswer` text NOT NULL,
	`improvedAnswer` text,
	`durationSec` integer,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`questionId`) REFERENCES `interviewQuestion`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sessionId`) REFERENCES `interviewSession`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviewFeedback` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sessionId` integer NOT NULL,
	`overallScore` integer DEFAULT 0 NOT NULL,
	`scores` text DEFAULT '{}' NOT NULL,
	`strongest` text DEFAULT '[]' NOT NULL,
	`weakest` text DEFAULT '[]' NOT NULL,
	`recommendations` text DEFAULT '[]' NOT NULL,
	`engine` text DEFAULT 'deterministic' NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`sessionId`) REFERENCES `interviewSession`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviewQuestion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sessionId` integer,
	`category` text DEFAULT 'general' NOT NULL,
	`questionText` text NOT NULL,
	`source` text DEFAULT 'bank' NOT NULL,
	`whyAsked` text,
	`evaluating` text,
	`answerStructure` text,
	`difficulty` text DEFAULT 'standard' NOT NULL,
	`orderIndex` integer DEFAULT 0 NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`sessionId`) REFERENCES `interviewSession`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `interviewSession` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`interviewType` text DEFAULT 'behavioral' NOT NULL,
	`mode` text DEFAULT 'text' NOT NULL,
	`difficulty` text DEFAULT 'standard' NOT NULL,
	`companyId` integer,
	`jobPostingId` integer,
	`status` text DEFAULT 'in-progress' NOT NULL,
	`startedAt` integer NOT NULL,
	`endedAt` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`jobPostingId`) REFERENCES `jobPosting`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `jobApplication` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`companyName` text NOT NULL,
	`jobTitle` text NOT NULL,
	`postingUrl` text,
	`jobPostingId` integer,
	`appliedAt` integer,
	`contactName` text,
	`contactEmail` text,
	`resumeVersionLabel` text,
	`resumeId` integer,
	`coverLetter` text,
	`salaryRange` text,
	`workArrangement` text,
	`status` text DEFAULT 'Interested' NOT NULL,
	`interviewAt` integer,
	`followUpAt` integer,
	`notes` text,
	`feedback` text,
	`rejectionReason` text,
	`archivedAt` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`jobPostingId`) REFERENCES `jobPosting`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`resumeId`) REFERENCES `resume`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `jobApplication_company_title_idx` ON `jobApplication` (`companyName`,`jobTitle`);--> statement-breakpoint
CREATE TABLE `jobMatch` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`jobPostingId` integer NOT NULL,
	`resumeId` integer,
	`compatibility` integer DEFAULT 0 NOT NULL,
	`matched` text DEFAULT '[]' NOT NULL,
	`missing` text DEFAULT '[]' NOT NULL,
	`analysis` text DEFAULT '{}' NOT NULL,
	`engine` text DEFAULT 'deterministic' NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`jobPostingId`) REFERENCES `jobPosting`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`resumeId`) REFERENCES `resume`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `jobPosting` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`companyName` text NOT NULL,
	`companyId` integer,
	`source` text DEFAULT 'manual' NOT NULL,
	`url` text,
	`location` text,
	`workArrangement` text,
	`salaryMin` integer,
	`salaryMax` integer,
	`salaryCurrency` text DEFAULT 'PHP' NOT NULL,
	`description` text,
	`requirements` text DEFAULT '{}' NOT NULL,
	`safetyFlags` text DEFAULT '[]' NOT NULL,
	`postedAt` text,
	`importedAt` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`companyId`) REFERENCES `company`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `learningRoadmap` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`planType` text DEFAULT '30' NOT NULL,
	`targetRole` text,
	`status` text DEFAULT 'active' NOT NULL,
	`startDate` text,
	`endDate` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `learningTask` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`roadmapId` integer NOT NULL,
	`day` integer DEFAULT 1 NOT NULL,
	`title` text NOT NULL,
	`objective` text,
	`explanation` text,
	`resources` text DEFAULT '[]' NOT NULL,
	`exercise` text,
	`knowledgeCheck` text,
	`estimatedMinutes` integer DEFAULT 30 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`completedAt` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`roadmapId`) REFERENCES `learningRoadmap`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `portfolioProject` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`objective` text,
	`targetRole` text,
	`skills` text DEFAULT '[]' NOT NULL,
	`requirements` text DEFAULT '[]' NOT NULL,
	`stack` text,
	`difficulty` text DEFAULT 'beginner' NOT NULL,
	`milestones` text DEFAULT '[]' NOT NULL,
	`testingRequirements` text,
	`readmeOutline` text,
	`resumeBullets` text DEFAULT '[]' NOT NULL,
	`interviewQuestions` text DEFAULT '[]' NOT NULL,
	`links` text DEFAULT '[]' NOT NULL,
	`screenshots` text DEFAULT '[]' NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'planned' NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reminder` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`type` text DEFAULT 'custom' NOT NULL,
	`title` text NOT NULL,
	`dueAt` integer NOT NULL,
	`relatedType` text,
	`relatedId` integer,
	`status` text DEFAULT 'pending' NOT NULL,
	`notes` text,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `researchSource` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`researchId` integer NOT NULL,
	`url` text NOT NULL,
	`title` text,
	`publishedAt` text,
	`confidence` text DEFAULT 'medium' NOT NULL,
	`snippet` text,
	`verified` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`researchId`) REFERENCES `companyResearch`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `resume` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text DEFAULT 'My Resume' NOT NULL,
	`targetRole` text,
	`document` text NOT NULL,
	`isPrimary` integer DEFAULT false NOT NULL,
	`importedFrom` text,
	`originalText` text,
	`archivedAt` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `resumeAnalysis` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`resumeId` integer NOT NULL,
	`engine` text DEFAULT 'deterministic' NOT NULL,
	`overallScore` integer DEFAULT 0 NOT NULL,
	`categories` text DEFAULT '[]' NOT NULL,
	`issues` text DEFAULT '[]' NOT NULL,
	`jobDescriptionText` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`resumeId`) REFERENCES `resume`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `resumeTemplate` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`category` text,
	`columns` integer DEFAULT 1 NOT NULL,
	`atsFriendly` integer DEFAULT true NOT NULL,
	`builtin` integer DEFAULT true NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `resumeTemplate_key_unique` ON `resumeTemplate` (`key`);--> statement-breakpoint
CREATE TABLE `resumeVersion` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`resumeId` integer NOT NULL,
	`label` text DEFAULT 'Snapshot' NOT NULL,
	`document` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`resumeId`) REFERENCES `resume`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `skill` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT 'general' NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `skill_name_category_uq` ON `skill` (`name`,`category`);--> statement-breakpoint
CREATE TABLE `skillAssessment` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`skillId` integer NOT NULL,
	`level` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT 'self-report' NOT NULL,
	`evidence` text,
	`assessedAt` integer NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL,
	FOREIGN KEY (`skillId`) REFERENCES `skill`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `technicalAssessment` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`track` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`difficulty` text DEFAULT 'beginner' NOT NULL,
	`timeLimitMin` integer,
	`builtin` integer DEFAULT true NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `userProfile` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`fullName` text,
	`email` text,
	`phone` text,
	`location` text,
	`educationLevel` text,
	`courseDegree` text,
	`graduationDate` text,
	`workExperienceYears` real,
	`internships` text,
	`employmentHistory` text,
	`employmentStatus` text,
	`employmentGapMonths` integer,
	`technicalSkills` text DEFAULT '[]' NOT NULL,
	`softSkills` text DEFAULT '[]' NOT NULL,
	`certifications` text DEFAULT '[]' NOT NULL,
	`personalProjects` text DEFAULT '[]' NOT NULL,
	`preferredRoles` text DEFAULT '[]' NOT NULL,
	`preferredIndustries` text DEFAULT '[]' NOT NULL,
	`expectedSalaryMin` integer,
	`expectedSalaryMax` integer,
	`currency` text DEFAULT 'PHP' NOT NULL,
	`workArrangement` text,
	`preferredLocation` text,
	`englishConfidence` integer,
	`studyHoursPerDay` real,
	`portfolioUrl` text,
	`githubUrl` text,
	`linkedinUrl` text,
	`professionalSummary` text,
	`onboardedAt` integer,
	`aiConsent` integer DEFAULT false NOT NULL,
	`aiConsentAt` integer,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `userSettings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`theme` text DEFAULT 'light' NOT NULL,
	`language` text DEFAULT 'en' NOT NULL,
	`redactContactInfo` integer DEFAULT true NOT NULL,
	`aiModelOverride` text,
	`monthlyBudgetUsd` real DEFAULT 5 NOT NULL,
	`demoMode` integer DEFAULT false NOT NULL,
	`updatedAt` integer NOT NULL
);
