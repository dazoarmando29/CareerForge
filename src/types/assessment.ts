/** Technical assessment models (PROJECT_SPEC §13). Objective, deterministic. */
import { z } from "zod";

export const TRACKS = [
  "it-support",
  "software-dev",
  "qa",
  "data-analysis",
  "networking-security",
  "general-aptitude",
] as const;

export type Track = (typeof TRACKS)[number];

export const TRACK_LABELS: Record<Track, string> = {
  "it-support": "IT Support",
  "software-dev": "Software Development",
  qa: "Software QA",
  "data-analysis": "Data Analysis",
  "networking-security": "Networking & Cybersecurity",
  "general-aptitude": "General IT Aptitude",
};

/**
 * Objective question types only — every question has a verifiable correct
 * option and a written explanation (spec §13: objective keys over AI grading).
 * "scenario" questions are multiple-choice over a realistic situation.
 */
export interface ObjectiveQuestion {
  id: string;
  type: "mcq" | "scenario";
  topic: string; // e.g. "DNS", "SQL joins", "test cases"
  difficulty: "beginner" | "intermediate" | "advanced";
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  /** Optional self-review checklist for open reflection (not auto-scored). */
  selfCheck?: string[];
}

export interface AssessmentBank {
  track: Track;
  title: string;
  description: string;
  questions: ObjectiveQuestion[];
}

export const objectiveQuestionSchema = z.object({
  id: z.string(),
  type: z.enum(["mcq", "scenario"]),
  topic: z.string(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  prompt: z.string(),
  options: z.array(z.string()).min(2),
  correctIndex: z.number().int().min(0),
  explanation: z.string(),
  selfCheck: z.array(z.string()).optional(),
});

export interface GradedQuestion {
  questionId: string;
  topic: string;
  prompt: string;
  selectedIndex: number | null;
  correctIndex: number;
  correct: boolean;
  explanation: string;
}

export interface AttemptResult {
  score: number; // 0..100
  totalQuestions: number;
  correctCount: number;
  graded: GradedQuestion[];
  /** Wrong answers that feed the personalized revision bank. */
  revisionItems: Array<{ topic: string; prompt: string; correctAnswer: string; explanation: string }>;
  topicScores: Array<{ topic: string; score: number; correct: number; total: number }>;
  guidance: string;
}
