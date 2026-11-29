/**
 * Career readiness scoring (ARCHITECTURE §8).
 *
 * Deterministic, weighted, and explainable. Every component score comes from
 * real evidence stored in the database; missing evidence contributes 0 with a
 * visible "needs evidence" note — the score NEVER assumes unproven ability.
 * Displayed to users as an estimate, never a hiring guarantee.
 */
import { clamp } from "@/lib/utils";

export interface ReadinessComponent {
  key: string;
  label: string;
  weight: number;
  score: number; // 0..100
  evidence: string; // what data produced this score
  needsEvidence: boolean;
  improvement: string;
}

export interface ReadinessReport {
  overall: number;
  components: ReadinessComponent[];
  disclaimer: string;
  topPriorities: string[];
}

export interface ReadinessInput {
  /** Latest deterministic resume analysis overall score (0-100) or null. */
  resumeQuality: number | null;
  /** Average of skill assessment levels scaled to 0-100, or null if none. */
  technicalSkills: number | null;
  /** Average interview feedback score (0-100), or null. */
  interviewPerformance: number | null;
  /** Communication self-assessment 1-5 scaled to 0-100, or null. */
  communication: number | null;
  /** Activity score computed from applications/follow-ups/research (0-100). */
  jobSearchActivity: number | null;
}

export function computeReadiness(input: ReadinessInput): ReadinessReport {
  const components: ReadinessComponent[] = [
    {
      key: "resume",
      label: "Resume quality",
      weight: 0.3,
      score: input.resumeQuality ?? 0,
      evidence: input.resumeQuality != null
        ? `Based on your latest resume analysis (${input.resumeQuality}/100).`
        : "No resume analysis yet — import or create a resume and run the analyzer.",
      needsEvidence: input.resumeQuality == null,
      improvement:
        input.resumeQuality == null
          ? "Run your resume through the Resume Analyzer."
          : input.resumeQuality < 70
            ? "Fix critical analyzer issues first: measurable achievements and ATS headings."
            : "Keep tailoring the resume per application.",
    },
    {
      key: "technical",
      label: "Technical skills",
      weight: 0.25,
      score: input.technicalSkills ?? 0,
      evidence: input.technicalSkills != null
        ? `Based on your technical assessment results (${input.technicalSkills}/100).`
        : "No technical assessments completed yet.",
      needsEvidence: input.technicalSkills == null,
      improvement:
        input.technicalSkills == null
          ? "Complete a technical assessment to establish your baseline (Phase 3 tracks are coming; skill self-assessment is available now)."
          : "Practice the topics you scored lowest on.",
    },
    {
      key: "interview",
      label: "Interview performance",
      weight: 0.2,
      score: input.interviewPerformance ?? 0,
      evidence: input.interviewPerformance != null
        ? `Based on your mock interview feedback (${input.interviewPerformance}/100).`
        : "No mock interviews completed yet.",
      needsEvidence: input.interviewPerformance == null,
      improvement:
        input.interviewPerformance == null
          ? "Practice at least one mock interview (Interview Coach opens in Phase 2; use the Answer Bank to prepare)."
          : "Re-practice the answers that scored lowest.",
    },
    {
      key: "communication",
      label: "Communication skills",
      weight: 0.1,
      score: input.communication ?? 0,
      evidence: input.communication != null
        ? `Self-assessment: ${input.communication}/5 confidence in English communication.`
        : "Self-assessment not set in your profile.",
      needsEvidence: input.communication == null,
      improvement:
        input.communication == null
          ? "Set your English confidence level in My Profile."
          : "Practice explaining technical concepts out loud, 10 minutes daily.",
    },
    {
      key: "activity",
      label: "Job-search activity",
      weight: 0.15,
      score: input.jobSearchActivity ?? 0,
      evidence: input.jobSearchActivity != null
        ? "Based on applications, follow-ups, and completed preparation tasks."
        : "No job-search activity recorded yet.",
      needsEvidence: input.jobSearchActivity == null,
      improvement:
        input.jobSearchActivity == null
          ? "Add your first application or research a target company."
          : "Stay consistent: a few targeted applications beat many generic ones.",
    },
  ];

  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  const overall = Math.round(
    components.reduce((s, c) => s + c.score * c.weight, 0) / totalWeight
  );

  const topPriorities = components
    .filter((c) => c.needsEvidence || c.score < 60)
    .sort((a, b) => b.weight * (100 - b.score) - a.weight * (100 - a.score))
    .slice(0, 3)
    .map((c) => `${c.label}: ${c.improvement}`);

  return {
    overall: clamp(overall, 0, 100),
    components,
    topPriorities,
    disclaimer:
      "Readiness is a transparent estimate based on the evidence listed per component. It is not a guarantee of employment — employers decide based on many factors outside this app.",
  };
}

/**
 * Job-search activity score: evidence-based, capped at 100.
 * 4 pts per application (max 40), 6 pts per interview secured (max 30),
 * 3 pts per company research saved (max 15), 5 pts per follow-up done (max 15).
 */
export function activityScore(stats: {
  applications: number;
  interviews: number;
  researches: number;
  followUpsDone: number;
}): number {
  return clamp(
    Math.min(stats.applications * 4, 40) +
      Math.min(stats.interviews * 6, 30) +
      Math.min(stats.researches * 3, 15) +
      Math.min(stats.followUpsDone * 5, 15),
    0,
    100
  );
}
