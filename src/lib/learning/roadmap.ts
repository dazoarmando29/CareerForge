/**
 * Personalized learning roadmap generator (PROJECT_SPEC §17).
 * Deterministic plan builder from the user's real weak topics and target role.
 * Free resources only. Mastered topics are excluded by the caller (spec §17:
 * never force unnecessary beginner lessons). Tasks carry objective, explanation,
 * resources, practical exercise, knowledge check, and time estimates.
 */
import type { Track } from "@/types/assessment";

export interface RoadmapTask {
  day: number;
  title: string;
  objective: string;
  explanation: string;
  resources: Array<{ title: string; url: string; free: boolean }>;
  exercise: string;
  knowledgeCheck: string;
  estimatedMinutes: number;
}

export interface RoadmapPlan {
  title: string;
  planType: "7" | "14" | "30" | "60" | "90" | "custom";
  targetRole: string | null;
  totalMinutes: number;
  tasks: RoadmapTask[];
  assumptions: string;
  disclaimer: string;
}

export interface RoadmapInput {
  targetRole: string | null;
  /** Weak topics from assessments, resume analysis, and role requirements. */
  weakTopics: string[];
  planDays: 7 | 14 | 30 | 60 | 90 | number;
  studyMinutesPerDay: number;
  /** Topics the user has already demonstrated — skipped in the plan. */
  masteredTopics?: string[];
}

/** Curated free resources by topic keywords. */
const FREE_RESOURCES: Array<{ match: RegExp; title: string; url: string }> = [
  { match: /sql|database|join|query/i, title: "SQLBolt — free interactive SQL lessons", url: "https://sqlbolt.com/" },
  { match: /sql|mysql/i, title: "Mode SQL Tutorial — analytics-focused SQL", url: "https://mode.com/sql-tutorial/" },
  { match: /html|css|web|responsive/i, title: "MDN — HTML & CSS guides", url: "https://developer.mozilla.org/en-US/docs/Learn" },
  { match: /javascript|js\b|dom/i, title: "freeCodeCamp — JavaScript Algorithms & Data Structures", url: "https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures/" },
  { match: /python/i, title: "freeCodeCamp — Scientific Computing with Python", url: "https://www.freecodecamp.org/learn/scientific-computing-with-python/" },
  { match: /git|github|version/i, title: "Git & GitHub for Beginners (freeCodeCamp)", url: "https://www.freecodecamp.org/news/git-and-github-for-beginners/" },
  { match: /network|tcp|ip|dns|dhcp|subnet|osi/i, title: "Professor Messer — CompTIA Network+ (free video course)", url: "https://www.professormesser.com/network-plus/n10-008/n10-008-video/n10-008-training-course/" },
  { match: /hardware|windows|troubleshoot|help desk|active directory|support/i, title: "Professor Messer — CompTIA A+ (free video course)", url: "https://www.professormesser.com/a-plus/" },
  { match: /security|phishing|incident|cyber/i, title: "Professor Messer — CompTIA Security+ (free video course)", url: "https://www.professormesser.com/security-plus/" },
  { match: /test|qa|bug|regression/i, title: "ISTQB Foundation syllabus & sample exams", url: "https://www.istqb.org/certifications/certified-tester-foundation-level" },
  { match: /excel|pivot|spreadsheet/i, title: "Excel Exposure — free Excel course", url: "https://excelexposure.com/" },
  { match: /power bi|tableau|visuali|dashboard|chart/i, title: "Microsoft Learn — Power BI fundamentals", url: "https://learn.microsoft.com/en-us/training/powerplatform/power-bi" },
  { match: /statistic|analytic|data inter/i, title: "Khan Academy — Statistics & Probability", url: "https://www.khanacademy.org/math/statistics-probability" },
  { match: /english|communicat|speak|interview intro/i, title: "British Council — LearnEnglish (free)", url: "https://learnenglish.britishcouncil.org/" },
  { match: /api|rest|postman/i, title: "Postman Learning Center — API testing", url: "https://learning.postman.com/docs/introduction/overview/" },
  { match: /linux|bash|shell/i, title: "Linux Journey — free interactive Linux basics", url: "https://linuxjourney.com/" },
  { match: /agile|scrum|kanban/i, title: "Atlassian Agile Coach — free", url: "https://www.atlassian.com/agile" },
  { match: /oop|object/i, title: "Java OOP concepts (freeCodeCamp)", url: "https://www.freecodecamp.org/news/object-oriented-programming-concepts-java/" },
  { match: /data structure|algorithm/i, title: "Khan Academy — Algorithms (free)", url: "https://www.khanacademy.org/computing/computer-science/algorithms" },
  { match: /docker|devops|deploy/i, title: "Docker 101 (free official tutorial)", url: "https://www.docker.com/101-tutorial/" },
  { match: /debug/i, title: "Debugging strategies (MDN)", url: "https://developer.mozilla.org/en-US/docs/Learn/Common_questions/Tools_and_setup/What_are_browser_developer_tools" },
  { match: /cv|resume|interview/i, title: "CareerForge Resume Studio (in-app practice)", url: "/resume-studio" },
];

function resourcesFor(topic: string): Array<{ title: string; url: string; free: boolean }> {
  const hits = FREE_RESOURCES.filter((r) => r.match.test(topic)).slice(0, 2);
  const base = hits.length > 0 ? hits : [FREE_RESOURCES[FREE_RESOURCES.length - 1]];
  return base.map((r) => ({ title: r.title, url: r.url, free: true }));
}

const EXERCISES: Array<{ match: RegExp; exercise: string; check: string }> = [
  { match: /sql|database/i, exercise: "Write and run 10 queries on a sample dataset (SELECT, WHERE, GROUP BY, JOIN, HAVING).", check: "Can you explain what each clause does without looking?" },
  { match: /network|subnet|tcp|dns/i, exercise: "Subnet 3 practice scenarios on paper and verify with a subnet calculator.", check: "Given 192.168.5.0/26, how many usable hosts are there?" },
  { match: /test|qa|bug/i, exercise: "Write 10 test cases and 3 bug reports for any public website you use.", check: "Could a stranger execute your test cases without asking you anything?" },
  { match: /html|css|javascript|web/i, exercise: "Build and deploy one small page applying today's topic.", check: "Does it work on a phone-sized screen?" },
  { match: /english|communicat/i, exercise: "Record yourself answering one interview question in 2 minutes; listen and rewrite the weak sentences.", check: "Did you answer the exact question in the first sentence?" },
  { match: /security|phishing/i, exercise: "Analyze 5 sample emails (real or practice) and classify each as safe/phishing with reasons.", check: "Can you name 3 red flags per suspicious email?" },
  { match: /excel|power bi|visuali/i, exercise: "Produce one summary table and one chart from a public dataset.", check: "Does the chart answer a specific business question?" },
];

function exerciseFor(topic: string): { exercise: string; check: string } {
  return (
    EXERCISES.find((e) => e.match.test(topic)) ?? {
      exercise: `Write a one-page summary of what you learned about "${topic}" and apply it to a small hands-on task.`,
      check: `Can you explain "${topic}" to a beginner in your own words?`,
    }
  );
}

function titleFor(role: string | null, days: number): string {
  return `${days}-Day ${role ? `${role} ` : "Job-Readiness "}Improvement Plan`;
}

export function generateRoadmap(input: RoadmapInput): RoadmapPlan {
  const planDays = Math.max(3, Math.min(180, Math.round(input.planDays)));
  const minutesPerDay = Math.max(15, Math.min(360, input.studyMinutesPerDay || 60));

  const mastered = new Set((input.masteredTopics ?? []).map((t) => t.toLowerCase()));
  const topics = input.weakTopics
    .filter((t) => t.trim() && !mastered.has(t.trim().toLowerCase()))
    .slice(0, 12);
  const workingTopics = topics.length > 0 ? topics : ["interview preparation", "portfolio project", "resume improvement"];

  const tasks: RoadmapTask[] = [];
  // Phases: learn (45%) → practice (35%) → prove & apply (20%).
  const learnDays = Math.max(1, Math.round(planDays * 0.45));
  const practiceDays = Math.max(1, Math.round(planDays * 0.35));
  const proveDays = Math.max(1, planDays - learnDays - practiceDays);

  let day = 1;
  const addTask = (task: Omit<RoadmapTask, "day">) => {
    if (day <= planDays) tasks.push({ day, ...task });
    day += 1;
  };

  // Learning phase: cycle through weak topics.
  for (let i = 0; i < learnDays && day <= planDays; i++) {
    const topic = workingTopics[i % workingTopics.length];
    const { exercise, check } = exerciseFor(topic);
    addTask({
      title: `Learn: ${topic}`,
      objective: `Understand the core concepts of ${topic} well enough to explain them simply.`,
      explanation:
        "Use active recall: read/watch first, then close the material and write what you remember. This builds durable memory far better than re-reading.",
      resources: resourcesFor(topic),
      exercise,
      knowledgeCheck: check,
      estimatedMinutes: minutesPerDay,
    });
  }

  // Practice phase: apply each topic in a task-sized deliverable.
  for (let i = 0; i < practiceDays && day <= planDays; i++) {
    const topic = workingTopics[i % workingTopics.length];
    const { exercise } = exerciseFor(topic);
    addTask({
      title: `Practice: ${topic}`,
      objective: `Produce one concrete artifact demonstrating ${topic}.`,
      explanation:
        "Employers trust evidence. A small finished artifact (a query set, a test suite, a fixed issue) beats hours of passive study.",
      resources: resourcesFor(topic),
      exercise,
      knowledgeCheck: "Could you show this artifact in an interview and answer questions about every decision in it?",
      estimatedMinutes: minutesPerDay,
    });
  }

  // Prove & apply phase: portfolio, resume, interview prep.
  const proveSteps: Array<{ title: string; objective: string; explanation: string; exercise: string; check: string }> = [
    {
      title: "Portfolio project work",
      objective: "Advance your portfolio project for the target role.",
      explanation: input.targetRole
        ? `Build something a ${input.targetRole} would be expected to handle — scope it to finishable size.`
        : "Build something finishable that demonstrates your target skills.",
      exercise: "Define today's milestone, implement it, and commit with a clear message.",
      check: "Is the project's README good enough for a stranger to understand and run it?",
    },
    {
      title: "Resume tailoring session",
      objective: "Update your resume with what you learned/practiced — truthfully.",
      explanation: "Add real project bullets with real specifics. Re-run the Resume Analyzer to confirm improvement.",
      exercise: "Rewrite 3 bullets with action verbs and real outcomes; run the analyzer.",
      check: "Does every claim on the resume survive a detailed follow-up question?",
    },
    {
      title: "Interview preparation",
      objective: "Practice answering questions about your weak topics and your gap story.",
      explanation: "Use the Interview Coach question packs and one mock interview. Honest, structured answers win offers.",
      exercise: "Complete one mock interview and rewrite your two weakest answers.",
      check: "Are your answers structured (STAR) and specific within 2 minutes each?",
    },
    {
      title: "Application block",
      objective: "Apply to 2 well-matched openings with tailored materials.",
      explanation: "Targeted applications with matched keywords convert far better than mass submissions.",
      exercise: "Use Job Matching on each posting, adjust the resume truthfully, and track the application.",
      check: "Did you verify you match most REQUIRED qualifications before applying?",
    },
    {
      title: "Weekly review & spaced repetition",
      objective: "Consolidate the week's learning into the Answer Bank and revision cards.",
      explanation: "Reviewing missed assessment items at increasing intervals cements memory (spaced repetition).",
      exercise: "Turn 5 learned points into flashcards and review the due queue.",
      check: "Can you still answer last week's knowledge checks correctly?",
    },
  ];

  for (let i = 0; i < proveDays && day <= planDays; i++) {
    const step = proveSteps[i % proveSteps.length];
    addTask({
      title: step.title,
      objective: step.objective,
      explanation: step.explanation,
      resources: resourcesFor(`${input.targetRole ?? ""} interview resume`),
      exercise: step.exercise,
      knowledgeCheck: step.check,
      estimatedMinutes: minutesPerDay,
    });
  }

  const totalMinutes = tasks.reduce((sum, t) => sum + t.estimatedMinutes, 0);
  const planType = ([7, 14, 30, 60, 90] as const).includes(planDays as 7)
    ? (String(planDays) as RoadmapPlan["planType"])
    : "custom";

  return {
    title: titleFor(input.targetRole, planDays),
    planType,
    targetRole: input.targetRole,
    totalMinutes,
    tasks,
    assumptions: `Assumes ${Math.round(minutesPerDay / 6) / 10} focused hours per day (${minutesPerDay} min), ${planDays} days, and that topics already demonstrated are skipped. Adjust the plan length or study time to reshape it.`,
    disclaimer:
      "This plan is generated from your recorded weak spots and target role. It is a study aid, not a guarantee of employment. Update it whenever your assessment results change.",
  };
}
