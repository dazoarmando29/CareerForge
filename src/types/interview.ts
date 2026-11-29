/** Interview preparation models (PROJECT_SPEC §11–12, §18). */
import { z } from "zod";

export const INTERVIEW_TYPES = [
  "hr",
  "recruiter",
  "behavioral",
  "situational",
  "technical",
  "hiring-manager",
  "panel",
  "final",
  "culture-fit",
  "salary",
] as const;

export type InterviewType = (typeof INTERVIEW_TYPES)[number];

export const INTERVIEW_TYPE_LABELS: Record<InterviewType, string> = {
  hr: "Initial HR Interview",
  recruiter: "Recruiter Screening",
  behavioral: "Behavioral Interview",
  situational: "Situational Interview",
  technical: "Technical Interview",
  "hiring-manager": "Hiring Manager Interview",
  panel: "Panel Interview",
  final: "Final Interview",
  "culture-fit": "Culture-Fit Interview",
  salary: "Salary Negotiation",
};

export interface BankQuestion {
  id: string;
  interviewType: InterviewType;
  category: string; // e.g. "introduction", "gap", "motivation", "technical"
  questionText: string;
  /** Why interviewers ask this — helps the user answer strategically. */
  whyAsked: string;
  /** What the interviewer is evaluating. */
  evaluating: string;
  /** Recommended answer structure (e.g. "Present → Relevant evidence → Fit"). */
  answerStructure: string;
  commonMistakes: string[];
  difficulty: "gentle" | "standard" | "tough";
  /** Role/company-specific follow-up probes. */
  followUps: string[];
  /** True for the employment-gap family (needs extra honesty guardrails). */
  gapRelated?: boolean;
}

// ---------------------------------------------------------------------------
// Mock interview session + feedback
// ---------------------------------------------------------------------------

export const feedbackScoresSchema = z.object({
  relevance: z.number().min(0).max(100),
  clarity: z.number().min(0).max(100),
  grammar: z.number().min(0).max(100),
  professionalism: z.number().min(0).max(100),
  structure: z.number().min(0).max(100),
  specificity: z.number().min(0).max(100),
  communication: z.number().min(0).max(100),
});
export type FeedbackScores = z.infer<typeof feedbackScoresSchema>;

export const answerFeedbackSchema = z.object({
  questionId: z.string(),
  questionText: z.string(),
  userAnswer: z.string(),
  scores: feedbackScoresSchema,
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  /** Improved example rewrites built ONLY from the user's own words. */
  improvedAnswer: z.string().nullable().default(null),
  /** Follow-up question the interviewer would ask next (probing mode). */
  followUp: z.string().nullable().default(null),
});
export type AnswerFeedback = z.infer<typeof answerFeedbackSchema>;

export const sessionFeedbackSchema = z.object({
  overallScore: z.number().min(0).max(100),
  scores: feedbackScoresSchema,
  strongest: z.array(z.string()).default([]),
  weakest: z.array(z.string()).default([]),
  improvedExamples: z.array(answerFeedbackSchema).default([]),
  studyTopics: z.array(z.string()).default([]),
  priorityPractice: z.array(z.string()).default([]),
  disclaimer: z.string(),
});
export type SessionFeedback = z.infer<typeof sessionFeedbackSchema>;

// ---------------------------------------------------------------------------
// Employment gap answer variants (spec §18 — truthful only)
// ---------------------------------------------------------------------------

export interface GapAnswerVariant {
  id: string;
  label: string; // "Short recruiter answer" | "Corporate answer" | ...
  text: string;
  /** Fields the user still needs to fill with real information. */
  missingEvidence: string[];
}
