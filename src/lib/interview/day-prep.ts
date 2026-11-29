/**
 * Interview day preparation (PROJECT_SPEC §25).
 * Compiles an honest brief from data that actually exists (research, posting,
 * resume, practiced answers) — missing pieces are listed as to-dos instead of
 * being filled with guesses. Includes the customizable checklist and the
 * emergency 15-minute review sequence.
 */
import type { BankQuestion } from "@/types/interview";
import { questionById } from "@/lib/interview/question-bank";

export interface BriefInput {
  companyName: string;
  roleTitle: string;
  scheduledAt: number | null;
  location: string | null;
  format: string | null; // on-site | video | phone
  companyOverview: string | null;
  jobSummary: string | null;
  resumeTitle: string | null;
  technicalTopics: string[];
  practicedQuestionTexts: string[];
  salaryNote: string | null;
}

export interface BriefSection {
  title: string;
  content: string[];
  missing?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  category: "documents" | "tech" | "logistics" | "preparation";
  appliesTo: ("on-site" | "video" | "phone")[] | "all";
  checked: boolean;
}

export interface DayPrepBrief {
  sections: BriefSection[];
  checklist: ChecklistItem[];
  review15Min: Array<{ minutes: number; task: string }>;
  disclaimer: string;
}

const CORE_QUESTIONS: Array<{ id: string; prep: string }> = [
  { id: "intro-tell-me", prep: "Rehearse your 30–45 second intro out loud once." },
  { id: "why-this-company", prep: "Have one specific company fact ready and why it matters to you." },
  { id: "why-hire-you", prep: "Two strengths with real evidence each." },
  { id: "gap-duration", prep: "Your honest gap explanation — calm, brief, forward-looking." },
  { id: "salary-expectation", prep: "Your researched range and the polite question back." },
];

export function buildDayPrep(input: BriefInput): DayPrepBrief {
  const sections: BriefSection[] = [];

  sections.push({
    title: "Company overview",
    content: input.companyOverview ? [input.companyOverview] : [],
    missing: input.companyOverview
      ? undefined
      : "No company research saved yet — run Company Research or read their official website/careers page tonight.",
  });

  sections.push({
    title: "Role summary",
    content: input.jobSummary ? [input.jobSummary] : [],
    missing: input.jobSummary ? undefined : "No job description saved — re-read the posting and note the top 3 required skills.",
  });

  sections.push({
    title: "The resume you submitted",
    content: input.resumeTitle ? [`Version: ${input.resumeTitle} — know every claim on it line by line.`] : [],
    missing: input.resumeTitle ? undefined : "No resume recorded for this application — bring 2–3 printed copies regardless.",
  });

  sections.push({
    title: "Technical topics to review",
    content: input.technicalTopics.length > 0 ? input.technicalTopics : [],
    missing:
      input.technicalTopics.length > 0
        ? undefined
        : "No topics recorded — extract the top required skills from the posting and review each for 5 minutes.",
  });

  const practiced = new Set(input.practicedQuestionTexts.map((t) => t.trim().toLowerCase()));
  const questionLines: string[] = [];
  for (const core of CORE_QUESTIONS) {
    const q: BankQuestion | undefined = questionById(core.id);
    if (!q) continue;
    const done = practiced.has(q.questionText.trim().toLowerCase());
    questionLines.push(`${done ? "✓ practiced" : "○ not practiced"} — ${q.questionText} (${core.prep})`);
  }
  sections.push({
    title: "Likely questions & your practice status",
    content: questionLines,
  });

  sections.push({
    title: "Your prepared answers",
    content: [
      "Employment-gap explanation: practiced in Interview Coach → Employment gap tab.",
      input.salaryNote ?? "Salary expectation: prepare a researched range and the question 'What is the budgeted range for this role?'",
      "Questions to ask THEM: about team structure, success metrics for the first 6 months, tools/training, and next steps.",
    ],
  });

  sections.push({
    title: "Logistics",
    content: [
      input.scheduledAt ? `When: ${new Date(input.scheduledAt).toLocaleString("en-PH")}` : "When: [ADD DATE/TIME]",
      `Where: ${input.location ?? (input.format === "video" ? "[VIDEO LINK]" : "[LOCATION]")}`,
      `Format: ${input.format ?? "[on-site / video / phone]"}`,
    ],
    missing: input.scheduledAt ? undefined : "Interview time not recorded yet — confirm it in writing.",
  });

  const checklist: ChecklistItem[] = [
    { id: "resume-copies", label: "2–3 printed copies of the exact resume version you submitted", category: "documents", appliesTo: "all", checked: false },
    { id: "portfolio", label: "Portfolio links ready to open (or printed screenshots)", category: "documents", appliesTo: "all", checked: false },
    { id: "ids", label: "Valid ID (some buildings require it for entry)", category: "documents", appliesTo: ["on-site"], checked: false },
    { id: "notes", label: "Notebook + pen with your question list written down", category: "documents", appliesTo: "all", checked: false },
    { id: "internet", label: "Internet connection checked (speed + stability)", category: "tech", appliesTo: ["video"], checked: false },
    { id: "camera-mic", label: "Camera and microphone tested on the exact app being used", category: "tech", appliesTo: ["video"], checked: false },
    { id: "software", label: "Interview software installed and updated (Teams/Zoom/Meet)", category: "tech", appliesTo: ["video"], checked: false },
    { id: "backup", label: "Phone number + mobile data ready as backup connection", category: "tech", appliesTo: ["video"], checked: false },
    { id: "quiet", label: "Quiet, well-lit space; neutral background", category: "tech", appliesTo: ["video"], checked: false },
    { id: "attire", label: "Professional attire prepared (and ironed) tonight", category: "logistics", appliesTo: "all", checked: false },
    { id: "route", label: "Route planned; arrive 15 minutes early (build in traffic buffer)", category: "logistics", appliesTo: ["on-site"], checked: false },
    { id: "contact", label: "Recruiter's phone number saved (in case of delays)", category: "logistics", appliesTo: "all", checked: false },
    { id: "research", label: "Company research reviewed — 3 facts you can mention", category: "preparation", appliesTo: "all", checked: false },
    { id: "questions", label: "Your questions for the interviewer written down (2–3)", category: "preparation", appliesTo: "all", checked: false },
    { id: "gap", label: "Employment-gap answer rehearsed out loud once today", category: "preparation", appliesTo: "all", checked: false },
    { id: "salary", label: "Salary expectation + 'What is the budgeted range?' ready", category: "preparation", appliesTo: "all", checked: false },
    { id: "sleep", label: "Sleep 7+ hours — a rested mind outperforms last-minute cramming", category: "preparation", appliesTo: "all", checked: false },
  ];

  return {
    sections,
    checklist,
    review15Min: [
      { minutes: 3, task: "Skim the company overview + one recent fact you can mention." },
      { minutes: 3, task: "Read the top 3 required skills from the posting; recall one real example per skill." },
      { minutes: 3, task: "Say your 30-second intro OUT LOUD — once, cleanly." },
      { minutes: 3, task: "Rehearse your employment-gap answer and your 'Tell me about yourself' opening." },
      { minutes: 3, task: "Breathe. Read your 2–3 questions for them. You prepared — now be present." },
    ],
    disclaimer:
      "This brief compiles only what exists in your CareerForge data plus standard preparation practice. Fill every missing item before the interview. This is a preparation aid, not a guarantee of an outcome — control what you can control.",
  };
}
