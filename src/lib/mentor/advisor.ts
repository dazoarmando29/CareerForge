/**
 * Career mentor — deterministic advisor core (PROJECT_SPEC §15).
 * Answers the spec's core mentoring questions from the user's REAL data with
 * direct, actionable advice. Runs fully offline; the AI layer (api/mentor)
 * enriches these answers when a provider is configured but never replaces
 * evidence with generic motivation.
 */

export interface MentorEvidence {
  readiness: { overall: number; components: Array<{ label: string; score: number; needsEvidence: boolean; improvement: string }> } | null;
  resumeScore: number | null;
  resumeCriticalIssues: number;
  applications: { total: number; interviews: number; offers: number; overdueFollowUps: number; thisWeek: number };
  assessmentTopics: Array<{ topic: string; score: number }>;
  interviewPerformance: number | null;
  profileCompletePct: number;
  missingProfileFields: string[];
  targetRole: string | null;
  studyHoursPerDay: number | null;
  employmentGapMonths: number | null;
  hasPortfolio: boolean;
}

export interface MentorAnswer {
  intent: string;
  answer: string;
  evidenceUsed: string[];
  nextActions: string[];
  mode: "offline-advisor";
}

type IntentId =
  | "ready-to-apply"
  | "study-today"
  | "career-fit"
  | "resume-failing"
  | "improve-answer"
  | "interview-prep"
  | "projects"
  | "explain-gap"
  | "weekly-priority"
  | "general";

const INTENT_PATTERNS: Array<{ id: IntentId; re: RegExp }> = [
  { id: "ready-to-apply", re: /\b(ready|should i apply|am i qualified|fit for (this|the) (job|role))\b/i },
  { id: "study-today", re: /\b(study|learn|practice|work on) (today|now|first|next)\b|\bwhat should i (study|learn|practice)\b/i },
  { id: "career-fit", re: /\b(which|what) (it )?(career|role|job|path|track)\b|\bsuits? (me|my (skills|current))\b/i },
  { id: "resume-failing", re: /\b(resume|cv)\b.*\b(fail|unsuccessful|not working|rejected|weak|improve|wrong)\b|\bwhy (is|does) my (resume|cv)\b/i },
  { id: "improve-answer", re: /\b(improve|fix|better) (my |this )?(answer|response|interview answer)\b/i },
  { id: "interview-prep", re: /\b(prep|prepare|read(y|ing)) .*(interview|for (the|my) interview)\b|\bwhat (should|do) i (study|learn|review) before\b/i },
  { id: "projects", re: /\b(project|portfolio|build)\b/i },
  { id: "explain-gap", re: /\b(gap|unemployed|unemployment|break)\b/i },
  { id: "weekly-priority", re: /\b(this week|weekly|priorit(y|ize)|focus on)\b/i },
];

export function detectIntent(message: string): IntentId {
  for (const { id, re } of INTENT_PATTERNS) {
    if (re.test(message)) return id;
  }
  return "general";
}

export function advise(message: string, ev: MentorEvidence): MentorAnswer {
  const intent = detectIntent(message);
  const used: string[] = [];
  let actions: string[] = [];
  let answer = "";

  const weakest = ev.readiness
    ? [...ev.readiness.components]
        .filter((c) => c.needsEvidence || c.score < 60)
        .sort((a, b) => a.score - b.score)
    : [];
  const weakTopics = [...ev.assessmentTopics].filter((t) => t.score < 60).sort((a, b) => a.score - b.score);

  switch (intent) {
    case "ready-to-apply": {
      const blockers: string[] = [];
      if (ev.resumeScore == null) blockers.push("your resume has not been analyzed yet");
      else if (ev.resumeCriticalIssues > 0) blockers.push(`your resume still has ${ev.resumeCriticalIssues} critical issue(s)`);
      if (ev.profileCompletePct < 60) blockers.push(`your profile is only ${ev.profileCompletePct}% complete`);
      if (ev.applications.total === 0) blockers.push("you have no application history to calibrate with");
      used.push(`Resume score: ${ev.resumeScore ?? "not analyzed"}`, `Profile: ${ev.profileCompletePct}%`, `Applications: ${ev.applications.total}`);
      answer =
        blockers.length === 0
          ? `Based on your data: your resume passes the critical checks and your profile is ${ev.profileCompletePct}% complete. That is enough to START applying deliberately — pick 2–3 roles where you meet most REQUIRED qualifications (use Job Matching to check), and treat early applications as practice rounds you learn from. Readiness estimate: ${ev.readiness?.overall ?? "n/a"}/100 — it is an estimate, not a verdict.`
          : `Not quite yet — here is what your data says first: ${blockers.join("; ")}. Fix those, then apply to roles where you meet most REQUIRED qualifications. Applying early with a strong resume beats applying fast with a weak one.`;
      actions = blockers.length > 0
        ? blockers.map((b) => `Resolve: ${b}`)
        : ["Use Job Matching against 3 real postings this week", "Track every application in the Job Tracker"];
      break;
    }
    case "study-today": {
      const focus = weakest[0];
      const topic = weakTopics[0];
      used.push(`Weakest readiness component: ${focus?.label ?? "none flagged"}`, `Weakest assessment topic: ${topic?.topic ?? "no assessments yet"}`);
      answer = `Today, work on ${topic ? `"${topic.topic}" (scored ${topic.score}/100 in your assessment)` : focus ? focus.label.toLowerCase() : "one concrete skill gap"}. ${topic ? "Open the Assessment revision bank and re-do the missed items, then practice the topic hands-on for 30 minutes." : focus?.improvement ?? "Take one small step from your daily plan."} ${ev.studyHoursPerDay ? `You have about ${ev.studyHoursPerDay}h/day — spend it on ONE topic, not five.` : ""}`;
      actions = [
        topic ? `Practice: ${topic.topic} (30–45 min hands-on)` : "Complete one daily task from the Overview",
        "Add anything you re-learned to the Answer Bank (spaced repetition does the rest)",
      ];
      break;
    }
    case "career-fit": {
      used.push(`Target role on file: ${ev.targetRole ?? "not set"}`, `Skills/assessments on file: ${ev.assessmentTopics.length} topic scores`);
      answer = `Your data points to ${ev.targetRole ? `"${ev.targetRole}" as your stated target` : "no single target yet — set one in My Profile"}. Rather than guessing from here, open Career Paths: it ranks all 17 entry-level IT roles against your actual skills and assessment evidence, with side-by-side comparison. Pick the top 2 that genuinely interest you — interest matters for staying motivated.`;
      actions = ["Open /career-paths and compare your top 2 matches", "Generate a roadmap for your chosen path"];
      break;
    }
    case "resume-failing": {
      used.push(`Resume score: ${ev.resumeScore ?? "not analyzed"}`, `Critical issues: ${ev.resumeCriticalIssues}`);
      answer = ev.resumeScore == null
        ? "I cannot diagnose what has not been measured. Run your resume through the analyzer first — it finds ATS problems, weak bullets, and missing evidence with specific fixes."
        : `Your resume scores ${ev.resumeScore}/100 with ${ev.resumeCriticalIssues} critical issue(s). The most common failure modes for entry-level IT resumes: (1) no measurable outcomes, (2) non-standard section headings that ATS software skips, (3) generic buzzwords instead of specifics, (4) not matching the posting's keywords. Fix the analyzer's critical items first, then tailor each application with Job Matching.`;
      actions = ["Open Resume Analysis and fix every critical item", "Re-run the analyzer after each fix to watch the score move"];
      break;
    }
    case "improve-answer": {
      used.push("Interview Coach question bank", `Interview performance evidence: ${ev.interviewPerformance ?? "none yet"}`);
      answer = "Paste the specific question into the Interview Coach practice flow and answer it there — the mock interview scores your structure (STAR), specificity, and relevance, and suggests a follow-up probe like a real interviewer. For example answers grounded in YOUR background, use the 'Example answer (from my profile)' button on any question card.";
      actions = ["Practice that question in a mock interview (coaching mode)", "Save your best version to the Answer Bank"];
      break;
    }
    case "interview-prep": {
      used.push(`Interview performance: ${ev.interviewPerformance ?? "no mock interviews yet"}`, "Company research + Interview Coach available");
      answer = "Before the interview, in this order: (1) Company Research — 3 facts you can mention, (2) Job Matching on the posting — know the top 3 required skills cold, (3) practice the gap question and 'Tell me about yourself' out loud, (4) one mock interview in standard mode, (5) the Interview Day page for logistics and the 15-minute review.";
      actions = ["Run Company Research for the employer", "Complete one mock interview tonight", "Open Interview Day the night before"];
      break;
    }
    case "projects": {
      used.push(`Portfolio on file: ${ev.hasPortfolio ? "yes" : "no projects saved yet"}`, `Target role: ${ev.targetRole ?? "not set"}`);
      answer = `Build ONE finishable project over many half-finished ones. The Portfolio builder has 9 role-matched blueprints with steps, testing requirements, README outlines, resume bullets, and interview questions${ev.targetRole ? ` — filtered toward ${ev.targetRole}` : ""}. Ship it, document it, and be ready to explain every decision in it.`;
      actions = ["Pick one blueprint in /portfolio and define this week's milestone", "Write the README as you go, not at the end"];
      break;
    }
    case "explain-gap": {
      used.push(`Gap on file: ${ev.employmentGapMonths ? `${ev.employmentGapMonths} months` : "not set in profile"}`);
      answer = `Your gap is ${ev.employmentGapMonths ? `about ${ev.employmentGapMonths} months` : "not recorded — set it in My Profile so advice stays specific"}. Explain it honestly in 2–3 sentences: acknowledge it, state what you actually did during it (study, projects, responsibilities), and pivot to why you are ready now. Never invent freelance work — employers verify, and a truthful gap with real self-study is a far better story than a fabricated one. Use the Employment Gap tab in Interview Coach to build and practice four variations.`;
      actions = ["Build your truthful gap answers in Interview Coach → Employment gap", "Practice the short version out loud until it feels calm"];
      break;
    }
    case "weekly-priority": {
      used.push(`Readiness: ${ev.readiness?.overall ?? "n/a"}/100`, `Applications this week: ${ev.applications.thisWeek}`, `Overdue follow-ups: ${ev.applications.overdueFollowUps}`);
      const weekly: string[] = [];
      if (ev.applications.overdueFollowUps > 0) weekly.push(`send ${ev.applications.overdueFollowUps} overdue follow-up(s)`);
      if (ev.applications.thisWeek === 0 && ev.applications.total > 0) weekly.push("apply to one well-matched role");
      if (weakest[0]) weekly.push(`improve: ${weakest[0].label.toLowerCase()}`);
      if (weakTopics[0]) weekly.push(`practice the weak topic "${weakTopics[0].topic}"`);
      answer = `This week, in order: ${weekly.length > 0 ? weekly.join("; then ") : "follow your daily plan on the Overview and protect consistency"}. With ${ev.studyHoursPerDay ?? "your"} hours/day, two focused goals beat five scattered ones.`;
      actions = weekly.length > 0 ? weekly.map((w) => `This week: ${w}`) : ["Keep the daily plan rolling"];
      break;
    }
    default: {
      used.push("Overview readiness, resume analysis, assessments, applications");
      answer =
        "I answer best from your real data — try asking: 'Am I ready to apply?', 'What should I study today?', 'Why might my resume be unsuccessful?', 'How can I explain my employment gap?', 'What should I prioritize this week?', or 'Which projects should I build?'. Everything I say is grounded in your profile, analyses, assessments, and application history — and when an AI provider is configured, I can go deeper (clearly labeled).";
      actions = ["Pick one specific question to start with"];
    }
  }

  return {
    intent,
    answer,
    evidenceUsed: used,
    nextActions: actions,
    mode: "offline-advisor",
  };
}
