/**
 * Deterministic resume analyzer (PROJECT_SPEC §5).
 *
 * Runs completely offline: no AI provider required. Produces category scores,
 * severity-classified issues, and actionable recommendations derived ONLY from
 * the user's own content. Optional AI enrichment happens separately (and is
 * clearly labeled) in lib/ai/jobs.ts.
 *
 * Scoring is explainable: every score maps to documented checks below and the
 * report includes human-readable explanations.
 */
import type {
  ResumeDocument,
  Section,
  ExperienceItem,
  CustomItem,
} from "@/types/resume";
import type {
  AnalysisIssue,
  CategoryScore,
  ResumeAnalysisReport,
  Severity,
} from "@/types/analysis";
import { newId } from "@/types/resume";
import { clamp, tokenize } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BUZZWORDS = [
  "team player",
  "hardworking",
  "hard-working",
  "results-oriented",
  "results driven",
  "go-getter",
  "think outside the box",
  "synergy",
  "synergize",
  "detail-oriented",
  "self-starter",
  "dynamic",
  "proactive",
  "multitasker",
  "excellent communication skills",
  "hard worker",
  "people person",
  "best of breed",
  "value add",
];

const WEAK_PHRASES = [
  "responsible for",
  "duties include",
  "duties included",
  "tasked with",
  "helped in",
  "worked on",
  "involved in",
  "assisted in",
  "familiar with computers",
  "knowledgeable in",
];

const STRONG_ACTION_VERBS = [
  "achieved", "analyzed", "automated", "built", "configured", "created", "delivered",
  "designed", "developed", "documented", "engineered", "implemented", "improved",
  "increased", "led", "maintained", "managed", "migrated", "optimized", "organized",
  "reduced", "resolved", "set up", "solved", "streamlined", "supported", "tested",
  "troubleshot", "trained", "deployed", "diagnosed", "installed", "monitored",
  "refactored", "researched", "secured", "standardized", "upgraded", "validated",
];

const STANDARD_HEADINGS: Record<string, string[]> = {
  summary: ["professional summary", "summary", "career objective", "objective", "profile", "about"],
  experience: ["work experience", "professional experience", "experience", "employment history", "work history"],
  education: ["education", "educational background", "academic background"],
  skills: ["technical skills", "skills", "core competencies", "technologies", "technical competencies"],
  projects: ["projects", "personal projects", "academic projects", "portfolio"],
  certifications: ["certifications", "certificates", "licenses", "trainings", "training"],
};

const REDUNDANT_SECTIONS = [
  "references",
  "reference",
  "personal references",
  "character reference",
  "personal information",
  "personal data",
];

const SENSITIVE_HEADERS = [
  "religion", "marital status", "civil status", "date of birth", "birth date",
  "birthday", "sss number", "tin number", "passport number", "gender", "age",
  "nationality", "citizenship", "father", "mother", "spouse",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function allText(doc: ResumeDocument): string {
  const parts: string[] = [doc.contact.fullName, doc.contact.headline];
  for (const s of doc.sections) {
    if (!s.visible) continue;
    if (s.type === "summary") parts.push(s.text);
    else if (s.type === "skills") parts.push(s.items.map((i) => `${i.name} ${i.level}`).join(" "));
    else {
      for (const item of s.items as Array<Record<string, unknown>>) {
        for (const v of Object.values(item)) {
          if (typeof v === "string") parts.push(v);
          else if (Array.isArray(v)) parts.push(v.filter((x) => typeof x === "string").join(" "));
        }
      }
    }
  }
  return parts.join("\n");
}

function allBullets(doc: ResumeDocument): { text: string; location: string }[] {
  const out: { text: string; location: string }[] = [];
  for (const s of doc.sections) {
    if (!s.visible) continue;
    if (s.type === "experience") {
      s.items.forEach((it: ExperienceItem, idx: number) => {
        const loc = `${s.title} > ${it.role || it.company || `entry ${idx + 1}`}`;
        it.bullets.forEach((b, bi) => out.push({ text: b, location: `${loc} > bullet ${bi + 1}` }));
      });
    } else if (s.type === "projects" || s.type === "custom") {
      const items = s.items as Array<{ title?: string; bullets?: string[] }>;
      items.forEach((it, idx: number) => {
        const loc = `${s.title} > ${it.title || `entry ${idx + 1}`}`;
        (it.bullets ?? []).forEach((b, bi) => out.push({ text: b, location: `${loc} > bullet ${bi + 1}` }));
      });
    }
  }
  return out.filter((b) => b.text.trim().length > 0);
}

function hasStandardHeading(doc: ResumeDocument, key: keyof typeof STANDARD_HEADINGS): boolean {
  const targets = STANDARD_HEADINGS[key];
  return doc.sections.some(
    (s) => s.visible && targets.includes(s.title.trim().toLowerCase())
  );
}

function detectDates(text: string): { start: number | null; end: number | null } {
  // Matches pairs like "Jan 2020 - Mar 2022", "2020-2022", "01/2020 – Present".
  const monthYear = /(\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*)?(\b20\d{2}\b)/gi;
  const years: number[] = [];
  let m: RegExpExecArray | null;
  while ((m = monthYear.exec(text)) !== null) {
    years.push(Number(m[2]));
  }
  if (years.length === 0) return { start: null, end: null };
  return { start: Math.min(...years), end: Math.max(...years) };
}

type IssueInput = {
  category: string;
  severity: Severity;
  message: string;
  recommendation: string;
  id?: string;
  location?: string | null;
  before?: string | null;
  after?: string | null;
};

function issue(input: IssueInput): AnalysisIssue {
  return {
    id: input.id ?? newId("iss"),
    category: input.category,
    severity: input.severity,
    message: input.message,
    location: input.location ?? null,
    recommendation: input.recommendation,
    before: input.before ?? null,
    after: input.after ?? null,
    source: "deterministic",
  };
}

/** Pure grammar transformation: "Responsible for managing X" -> "Managed X". */
function deWeakPhrase(bullet: string): string | null {
  const re = /^(responsible for|tasked with)\s+(.+)$/i;
  const match = bullet.trim().match(re);
  if (!match) return null;
  let rest = match[2];
  const ing = rest.match(/^([a-z]+)(ing|e?ing)\b(.*)$/i);
  if (ing) {
    const stem = ing[1];
    const tail = ing[3];
    const past = /e$/.test(stem) ? `${stem}d` : /[^aeiou]y$/.test(stem) ? `${stem.slice(0, -1)}ied` : `${stem}ed`;
    return past.charAt(0).toUpperCase() + past.slice(1) + tail;
  }
  return match[2].charAt(0).toUpperCase() + match[2].slice(1);
}

// ---------------------------------------------------------------------------
// Category checks
// ---------------------------------------------------------------------------

interface CheckResult {
  score: number;
  explanation: string;
  issues: AnalysisIssue[];
}

function checkAts(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;

  for (const key of ["summary", "experience", "education", "skills"] as const) {
    if (!hasStandardHeading(doc, key)) {
      score -= 12;
      issues.push(
        issue({
          category: "ATS Compatibility",
          severity: "critical",
          message: `No standard "${STANDARD_HEADINGS[key][0]}" heading detected. ATS software groups content by section titles.`,
          recommendation: `Rename your section to a standard title such as "${STANDARD_HEADINGS[key][0]}".`,
        })
      );
    }
  }

  const nonStandard = doc.sections.filter(
    (s) =>
      s.visible &&
      s.type !== "custom" &&
      s.type !== "summary" &&
      !Object.values(STANDARD_HEADINGS).some((arr) =>
        arr.includes(s.title.trim().toLowerCase())
      )
  );
  for (const s of nonStandard) {
    score -= 6;
    issues.push(
      issue({
        category: "ATS Compatibility",
        severity: "recommended",
        message: `Section title "${s.title}" is non-standard and may be ignored by ATS parsers.`,
        location: s.title,
        recommendation: "Use a conventional heading (e.g. \"Work Experience\", \"Technical Skills\").",
      })
    );
  }

  if (!doc.contact.email && !doc.contact.phone) {
    score -= 15;
    issues.push(
      issue({
        category: "ATS Compatibility",
        severity: "critical",
        message: "Contact information is incomplete — recruiters need at least an email or phone number.",
        recommendation: "Add your email address and phone number in the contact block.",
      })
    );
  }

  const customCount = doc.sections.filter((s) => s.type === "custom" && s.visible).length;
  if (customCount > 3) {
    score -= 8;
    issues.push(
      issue({
        category: "ATS Compatibility",
        severity: "optional",
        message: `${customCount} custom sections may confuse ATS parsers that expect standard sections.`,
        recommendation: "Keep custom sections to 1–2 and use plain descriptive titles.",
      })
    );
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Standard section headings and contact details make this resume easy for ATS software to parse."
        : "Some structural choices could cause ATS software to misread or skip content.",
    issues,
  };
}

function checkFormatting(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;
  const visible = doc.sections.filter((s) => s.visible);
  const bullets = allBullets(doc);
  const words = allText(doc).split(/\s+/).filter(Boolean).length;

  if (words < 200) {
    score -= 20;
    issues.push(
      issue({
        category: "Formatting & Readability",
        severity: "recommended",
        message: `Resume content is very short (~${words} words). Entry-level IT resumes typically need 250–600 words.`,
        recommendation: "Add real projects, coursework, or training details to give reviewers substance to evaluate.",
      })
    );
  } else if (words > 900) {
    score -= 15;
    issues.push(
      issue({
        category: "Formatting & Readability",
        severity: "recommended",
        message: `Resume content is long (~${words} words) and risks spilling past two pages.`,
        recommendation: "Trim repetition and keep each role to 3–5 high-impact bullets.",
      })
    );
  }

  for (const s of visible) {
    if (s.type === "experience" || s.type === "projects" || s.type === "custom") {
      for (const item of s.items as Array<{ bullets?: string[]; role?: string; title?: string }>) {
        const count = (item.bullets ?? []).filter((b) => b.trim()).length;
        const label = item.role || item.title || s.title;
        if (count > 7) {
          score -= 5;
          issues.push(
            issue({
              category: "Formatting & Readability",
              severity: "optional",
              message: `"${label}" has ${count} bullets; 3–5 per role keeps the resume scannable.`,
              location: `${s.title} > ${label}`,
              recommendation: "Keep the strongest bullets and fold the rest into related roles.",
            })
          );
        }
      }
    }
  }

  const longBullets = bullets.filter((b) => b.text.trim().split(/\s+/).length > 32);
  for (const b of longBullets.slice(0, 3)) {
    score -= 4;
    issues.push(
      issue({
        category: "Formatting & Readability",
        severity: "optional",
        message: "This bullet is longer than 2 lines and loses impact.",
        location: b.location,
        before: b.text,
        recommendation: "Split it into two bullets or cut supporting detail.",
      })
    );
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Length and bullet structure are within recruiter-friendly ranges."
        : "Bullet length or overall content volume reduces scannability.",
    issues,
  };
}

function checkGrammar(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;
  const bullets = allBullets(doc);

  for (const b of bullets) {
    const text = b.text.trim();
    if (!text) continue;

    if (/\b(\w+)\s+\1\b/i.test(text)) {
      score -= 4;
      issues.push(
        issue({
          category: "Grammar & Spelling",
          severity: "recommended",
          message: "Repeated word detected.",
          location: b.location,
          before: text,
          recommendation: "Remove the duplicated word.",
        })
      );
    }
    if (/\s{2,}|\t/.test(b.text)) {
      score -= 2;
      issues.push(
        issue({
          category: "Grammar & Spelling",
          severity: "optional",
          message: "Double spaces or tabs can look unpolished in PDF exports.",
          location: b.location,
          before: text,
          recommendation: "Use single spaces between words.",
        })
      );
    }
    if (/^[a-z]/.test(text)) {
      score -= 3;
      issues.push(
        issue({
          category: "Grammar & Spelling",
          severity: "recommended",
          message: "Bullet does not start with a capital letter.",
          location: b.location,
          before: text,
          after: text.charAt(0).toUpperCase() + text.slice(1),
          recommendation: "Start each bullet with a capital letter.",
        })
      );
    }
    if (/[!?]{2,}/.test(text)) {
      score -= 3;
      issues.push(
        issue({
          category: "Grammar & Spelling",
          severity: "recommended",
          message: "Avoid exclamation marks in resumes.",
          location: b.location,
          before: text,
          recommendation: "Replace with a period; keep the tone professional.",
        })
      );
    }
  }

  // Punctuation consistency across bullets
  const endings = bullets.map((b) => {
    const t = b.text.trim();
    return t.endsWith(".") ? "." : "";
  });
  const withDot = endings.filter((e) => e === ".").length;
  if (bullets.length >= 4 && withDot > 0 && withDot < bullets.length) {
    score -= 5;
    issues.push(
      issue({
        category: "Grammar & Spelling",
        severity: "optional",
        message: "Inconsistent bullet punctuation — some bullets end with a period, others don't.",
        recommendation: "Pick one style (period on every bullet or none) and apply it consistently.",
      })
    );
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "No obvious grammar or spelling problems detected by the offline checker."
        : "Minor grammar and consistency issues were detected (basic offline checks only).",
    issues,
  };
}

function checkTone(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;
  const text = allText(doc).toLowerCase();
  const bullets = allBullets(doc);

  for (const buzz of BUZZWORDS) {
    if (text.includes(buzz)) {
      score -= 5;
      issues.push(
        issue({
          category: "Professional Tone",
          severity: "recommended",
          message: `Overused buzzword "${buzz}" adds little evidence of ability.`,
          recommendation: `Replace "${buzz}" with a concrete example of the skill in action.`,
        })
      );
    }
  }

  for (const b of bullets) {
    if (/\b(i|my|me|we|our)\b/i.test(b.text.trim().split(/\s+/).slice(0, 4).join(" "))) {
      score -= 3;
      issues.push(
        issue({
          category: "Professional Tone",
          severity: "optional",
          message: "Resume bullets should avoid first-person pronouns.",
          location: b.location,
          before: b.text,
          after: b.text.replace(/\b(my|our)\s+/gi, "").replace(/^(i|we)\s+/i, ""),
          recommendation: "Write in implied first person (\"Built a ticketing system…\").",
        })
      );
      break; // one representative issue is enough
    }
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Tone is professional and evidence-focused."
        : "Buzzwords or informal phrasing weaken the professional tone.",
    issues,
  };
}

function checkAchievements(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;
  const bullets = allBullets(doc);
  const measurable = bullets.filter((b) => /\d/.test(b.text));

  if (bullets.length >= 4) {
    const ratio = measurable.length / bullets.length;
    if (ratio < 0.25) {
      score -= 30;
      issues.push(
        issue({
          category: "Measurable Achievements",
          severity: "critical",
          message: `Only ${measurable.length} of ${bullets.length} bullets contain numbers or measurable results. Employers look for evidence of impact.`,
          recommendation:
            "For each role, add REAL figures where they exist (users served, tickets resolved, test cases written, hours saved, grades, class size). If a number does not exist, describe the concrete outcome instead — never invent one.",
        })
      );
    } else if (ratio < 0.5) {
      score -= 15;
      issues.push(
        issue({
          category: "Measurable Achievements",
          severity: "recommended",
          message: `${measurable.length} of ${bullets.length} bullets contain measurable evidence.`,
          recommendation: "Add real, verifiable figures to more bullets where they exist.",
        })
      );
    }

    const weak = bullets.filter((b) => WEAK_PHRASES.some((p) => b.text.toLowerCase().startsWith(p)));
    for (const b of weak.slice(0, 3)) {
      score -= 5;
      const after = deWeakPhrase(b.text);
      issues.push(
        issue({
          category: "Weak Descriptions",
          severity: "recommended",
          message: `Weak opener ("${WEAK_PHRASES.find((p) => b.text.toLowerCase().startsWith(p))}") describes duties instead of results.`,
          location: b.location,
          before: b.text,
          after: after ?? undefined,
          recommendation: "Start with a strong action verb and state what changed because of your work.",
        })
      );
    }
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Bullets include concrete, measurable evidence of your work."
        : "Descriptions need more measurable outcomes and stronger openers.",
    issues,
  };
}

function checkSkillsClarity(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;
  const skillsSections = doc.sections.filter((s) => s.type === "skills" && s.visible);
  const skillNames = skillsSections.flatMap((s) =>
    (s as { items: { name: string }[] }).items.map((i) => i.name.trim()).filter(Boolean)
  );

  if (skillNames.length === 0) {
    score -= 30;
    issues.push(
      issue({
        category: "Technical Skills Clarity",
        severity: "critical",
        message: "No technical skills listed. For IT applications this section is scanned first.",
        recommendation: "List the specific tools, languages, and systems you have actually used (class projects count).",
      })
    );
  } else if (skillNames.length < 6) {
    score -= 12;
    issues.push(
      issue({
        category: "Technical Skills Clarity",
        severity: "recommended",
        message: `Only ${skillNames.length} skills listed. Entry-level IT resumes usually list 8–15 specific skills.`,
        recommendation: "Add specific, named technologies you have genuinely worked with.",
      })
    );
  }

  const vague = skillNames.filter((s) =>
    ["computer literate", "ms office", "microsoft office", "internet", "windows", "computer skills", "it knowledge"].includes(s.toLowerCase())
  );
  if (vague.length > 0 && vague.length >= skillNames.length / 2) {
    score -= 15;
    issues.push(
      issue({
        category: "Technical Skills Clarity",
        severity: "recommended",
        message: `Skills like "${vague[0]}" are too generic for IT roles.`,
        recommendation: "Replace generic skills with specifics (e.g. \"Excel PivotTables & VLOOKUP\", \"Windows 10/11 troubleshooting\").",
      })
    );
  }

  // Repetitive bullet openers
  const bullets = allBullets(doc).map((b) => b.text.trim().split(/\s+/)[0]?.toLowerCase() ?? "");
  const counts = new Map<string, number>();
  bullets.forEach((v) => v && counts.set(v, (counts.get(v) ?? 0) + 1));
  const repeated = [...counts.entries()].filter(([, c]) => c >= 4).sort((a, b) => b[1] - a[1]);
  if (repeated.length > 0) {
    score -= 8;
    issues.push(
      issue({
        category: "Repetitive Wording",
        severity: "recommended",
        message: `"${repeated[0][0]}" starts ${repeated[0][1]} bullets. Variety keeps the reader engaged.`,
        recommendation: `Swap some instances for synonyms${STRONG_ACTION_VERBS.slice(0, 6).join(", ")} …`,
      })
    );
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Skills are specific and varied — easy for recruiters and ATS keyword matching."
        : "Skills list needs more specificity and variety.",
    issues,
  };
}

function checkJobFit(doc: ResumeDocument): CheckResult {
  const issues: AnalysisIssue[] = [];
  let score = 100;

  const hasItSkills = doc.sections.some(
    (s) => s.type === "skills" && s.visible && (s as { items: unknown[] }).items.length > 0
  );
  const hasProjects = doc.sections.some((s) => s.type === "projects" && s.visible && s.items.length > 0);
  const hasEducation = doc.sections.some((s) => s.type === "education" && s.visible && s.items.length > 0);

  if (!hasEducation) {
    score -= 15;
    issues.push(
      issue({
        category: "Entry-Level IT Suitability",
        severity: "recommended",
        message: "No education section found. Many entry-level IT roles screen for a degree or relevant training.",
        recommendation: "Add your degree, or relevant coursework/certifications if you are still studying.",
      })
    );
  }
  if (!hasProjects && !hasItSkills) {
    score -= 15;
    issues.push(
      issue({
        category: "Entry-Level IT Suitability",
        severity: "recommended",
        message: "No projects or technical skills shown — entry-level IT employers look for hands-on evidence.",
        recommendation: "Add school, personal, or practice projects with the tools you used.",
      })
    );
  }

  // Unnecessary / sensitive information
  for (const s of doc.sections) {
    if (!s.visible) continue;
    const title = s.title.trim().toLowerCase();
    if (REDUNDANT_SECTIONS.includes(title)) {
      score -= 8;
      issues.push(
        issue({
          category: "Unnecessary Information",
          severity: "recommended",
          message: `"${s.title}" is outdated on modern resumes and wastes space.`,
          location: s.title,
          recommendation: "Remove this section; references are provided later in the process.",
        })
      );
    }
    if (SENSITIVE_HEADERS.some((h) => title.includes(h))) {
      score -= 10;
      issues.push(
        issue({
          category: "Unnecessary Information",
          severity: "critical",
          message: `"${s.title}" is sensitive personal information that should never be on a resume.`,
          location: s.title,
          recommendation: "Remove it. Philippine employers do not require religion, marital status, or government IDs on resumes.",
        })
      );
    }
    if (s.type === "custom") {
      for (const item of (s as { items: CustomItem[] }).items) {
        const blob = `${item.title} ${item.subtitle}`.toLowerCase();
        if (blob.includes("available upon request") || blob.includes("references available")) {
          score -= 5;
          issues.push(
            issue({
              category: "Unnecessary Information",
              severity: "optional",
              message: '"Available upon request" is filler that everyone assumes.',
              location: `${s.title} > ${item.title}`,
              recommendation: "Delete the line and use the space for evidence of your skills.",
            })
          );
        }
      }
    }
  }

  return {
    score: clamp(score, 0, 100),
    explanation:
      score >= 85
        ? "Content is focused on what entry-level IT employers actually look for."
        : "Some content distracts from your IT suitability or is missing key evidence.",
    issues,
  };
}

// ---------------------------------------------------------------------------
// Keyword alignment (job description)
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  ("a an the and or but if then than that this these those with within without for from into onto of to in on at by be been being is are was were will would shall should can could may might must do does did done have has had our your you we they them their he she it its as per via etc role job position work working experience years year company team team's responsibilities requirements required preferred qualifications skill skills ability able strong excellent good great plus nice using use used etc including include ensures ensure support provide deliver develop implement maintain ensure ability opportunities opportunity candidates candidate applicants applicant apply application hiring employer employers salary compensation benefits location onsite on-site hybrid remote full time fulltime part time gender age").split(
    /\s+/
  )
);

function extractKeywords(jd: string, limit = 25): string[] {
  const freq = new Map<string, number>();
  for (const t of tokenize(jd)) {
    if (STOPWORDS.has(t) || /^\d+$/.test(t)) continue;
    freq.set(t, (freq.get(t) ?? 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([t]) => t);
}

export function alignKeywords(
  doc: ResumeDocument,
  jobDescription: string
): { matched: string[]; missing: string[]; coverage: number; issues: AnalysisIssue[] } {
  const resumeTokens = new Set(tokenize(allText(doc)));
  const keywords = extractKeywords(jobDescription);
  const matched = keywords.filter((k) => resumeTokens.has(k));
  const missing = keywords.filter((k) => !resumeTokens.has(k));
  const coverage = keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0;
  const issues: AnalysisIssue[] = [];
  if (missing.length > 0) {
    issues.push(
      issue({
        category: "Keyword Relevance",
        severity: coverage < 40 ? "critical" : "recommended",
        message: `Your resume covers ${coverage}% of the frequent job-description keywords. Missing: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? "…" : ""}`,
        recommendation:
          "Add only the keywords that truthfully describe your experience (class projects and training count). Never list tools you have not used.",
      })
    );
  }
  return { matched, missing, coverage, issues };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function analyzeResume(
  doc: ResumeDocument,
  opts: { jobDescription?: string | null } = {}
): ResumeAnalysisReport {
  const checks: { key: string; label: string; weight: number; result: CheckResult }[] = [
    { key: "ats", label: "ATS Compatibility", weight: 0.2, result: checkAts(doc) },
    { key: "formatting", label: "Formatting & Readability", weight: 0.12, result: checkFormatting(doc) },
    { key: "grammar", label: "Grammar & Spelling", weight: 0.12, result: checkGrammar(doc) },
    { key: "tone", label: "Professional Tone", weight: 0.1, result: checkTone(doc) },
    { key: "achievements", label: "Measurable Achievements", weight: 0.18, result: checkAchievements(doc) },
    { key: "skills", label: "Technical Skills Clarity", weight: 0.16, result: checkSkillsClarity(doc) },
    { key: "fit", label: "Entry-Level IT Suitability", weight: 0.12, result: checkJobFit(doc) },
  ];

  const issues: AnalysisIssue[] = checks.flatMap((c) => c.result.issues);
  const categories: CategoryScore[] = checks.map((c) => ({
    key: c.key,
    label: c.label,
    score: c.result.score,
    explanation: c.result.explanation,
    weight: c.weight,
  }));

  let keywordAlignment: ResumeAnalysisReport["keywordAlignment"] = null;
  if (opts.jobDescription && opts.jobDescription.trim().length > 40) {
    const align = alignKeywords(doc, opts.jobDescription);
    keywordAlignment = {
      matched: align.matched,
      missing: align.missing,
      coverage: align.coverage,
    };
    categories.push({
      key: "keywords",
      label: "Keyword Relevance (vs job description)",
      score: align.coverage,
      explanation: `Your resume contains ${align.coverage}% of the most frequent keywords from the pasted job description.`,
      weight: 0.2,
    });
    issues.push(...align.issues);
  }

  const totalWeight = categories.reduce((sum, c) => sum + c.weight, 0);
  const overallScore = Math.round(
    categories.reduce((sum, c) => sum + c.score * c.weight, 0) / (totalWeight || 1)
  );

  const critical = issues.filter((i) => i.severity === "critical").length;
  const summary =
    critical > 0
      ? `${critical} critical issue${critical > 1 ? "s" : ""} should be fixed before applying. Overall readiness of this resume: ${overallScore}/100 (deterministic estimate, not a hiring guarantee).`
      : `No critical issues detected. Overall quality estimate: ${overallScore}/100. Keep strengthening measurable evidence as you gain real experience.`;

  return {
    overallScore,
    categories,
    issues,
    keywordAlignment,
    summary,
    engine: "deterministic",
  };
}
