/**
 * "What should I do today?" task generator (spec §4).
 * Deterministic: recommendations are derived from the user's actual state and
 * available study time — never generic filler. Pure function (unit-testable).
 */
export interface DailyContext {
  hasResume: boolean;
  hasResumeAnalysis: boolean;
  resumeScore: number | null;
  profileCompletePct: number; // 0..100
  missingProfileFields: string[];
  overdueFollowUps: number;
  interviewsWithin7Days: number;
  applicationsThisWeek: number;
  activeApplications: number;
  studyHoursPerDay: number | null;
  hasAnswerBankEntries: boolean;
  technicalAssessmentDone: boolean;
}

export interface DailyTask {
  id: string;
  title: string;
  reason: string;
  minutes: number;
  href: string;
  priority: "high" | "medium" | "low";
}

const QUICK = 10;
const STANDARD = 25;
const DEEP = 45;

export function buildDailyTasks(ctx: DailyContext): DailyTask[] {
  const tasks: DailyTask[] = [];

  if (!ctx.hasResume) {
    tasks.push({
      id: "create-resume",
      title: "Create or import your first resume",
      reason: "Everything else in the platform builds on your resume.",
      minutes: DEEP,
      href: "/resume-studio",
      priority: "high",
    });
  } else if (!ctx.hasResumeAnalysis) {
    tasks.push({
      id: "analyze-resume",
      title: "Run the resume analyzer",
      reason: "Find critical issues before applying anywhere.",
      minutes: QUICK,
      href: "/resume-analysis",
      priority: "high",
    });
  } else if (ctx.resumeScore != null && ctx.resumeScore < 70) {
    tasks.push({
      id: "fix-resume-issues",
      title: "Fix the critical issues found in your resume",
      reason: `Your latest analysis scored ${ctx.resumeScore}/100 — critical issues are the fastest improvement.`,
      minutes: STANDARD,
      href: "/resume-analysis",
      priority: "high",
    });
  }

  if (ctx.overdueFollowUps > 0) {
    tasks.push({
      id: "follow-ups",
      title: `Send ${ctx.overdueFollowUps} overdue follow-up${ctx.overdueFollowUps > 1 ? "s" : ""}`,
      reason: "Polite follow-ups keep your applications moving.",
      minutes: QUICK,
      href: "/job-tracker",
      priority: "high",
    });
  }

  if (ctx.interviewsWithin7Days > 0) {
    tasks.push({
      id: "interview-prep",
      title: "Prepare for your upcoming interview",
      reason: `${ctx.interviewsWithin7Days} interview(s) within 7 days — company research and practice matter most now.`,
      minutes: DEEP,
      href: "/interview-coach",
      priority: "high",
    });
  }

  if (ctx.profileCompletePct < 60 && ctx.missingProfileFields.length > 0) {
    tasks.push({
      id: "complete-profile",
      title: `Complete your profile (${ctx.profileCompletePct}%)`,
      reason: `Missing: ${ctx.missingProfileFields.slice(0, 3).join(", ")}${ctx.missingProfileFields.length > 3 ? "…" : ""}. Recommendations get sharper with real data.`,
      minutes: STANDARD,
      href: "/profile",
      priority: "medium",
    });
  }

  if (ctx.activeApplications > 0 && ctx.applicationsThisWeek === 0) {
    tasks.push({
      id: "apply-this-week",
      title: "Apply to one well-matched job this week",
      reason: "Consistent, targeted applications beat bursts of generic ones.",
      minutes: DEEP,
      href: "/job-tracker",
      priority: "medium",
    });
  }

  if (!ctx.technicalAssessmentDone) {
    tasks.push({
      id: "tech-assessment",
      title: "Take a short technical assessment",
      reason: "Establishes your baseline so study time targets real gaps.",
      minutes: STANDARD,
      href: "/technical-assessments",
      priority: "medium",
    });
  }

  if (!ctx.hasAnswerBankEntries) {
    tasks.push({
      id: "answer-bank",
      title: "Draft your answer for \"Tell me about yourself\"",
      reason: "The most common opener — a prepared answer builds confidence.",
      minutes: QUICK,
      href: "/answer-bank",
      priority: "low",
    });
  }

  // Size the plan to the user's available time (spec §4).
  const budget = Math.max(QUICK, Math.round((ctx.studyHoursPerDay ?? 1) * 60));
  const sized: DailyTask[] = [];
  let used = 0;
  for (const t of tasks) {
    if (used + t.minutes <= budget || sized.length === 0) {
      sized.push(t);
      used += t.minutes;
    }
    if (sized.length >= 5) break;
  }
  return sized;
}
