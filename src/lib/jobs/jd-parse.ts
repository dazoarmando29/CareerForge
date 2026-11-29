/**
 * Job description parsing + resume matching (PROJECT_SPEC §9).
 * Deterministic extraction with honest requirement classification:
 * demonstrated | self-reported | partial | missing | unknown.
 * AI enrichment can be layered on later; this engine works offline and never
 * inflates the user's match (missing preferred skills are NOT blockers).
 */
import type { JobRequirement, ParsedJobRequirements, RequirementState } from "@/types/job";
import type { ResumeDocument } from "@/types/resume";
import type { ProfileDto } from "@/types/profile";
import { tokenize, clamp } from "@/lib/utils";

const SKILL_VOCAB = [
  "javascript", "typescript", "python", "java", "c#", "php", "html", "css", "sql", "mysql",
  "postgresql", "mongodb", "react", "angular", "vue", "node.js", "nodejs", "express", "git",
  "github", "linux", "windows", "active directory", "dhcp", "dns", "tcp/ip", "networking",
  "firewall", "vpn", "excel", "power bi", "tableau", "selenium", "jira", "agile", "scrum",
  "rest api", "apis", "docker", "kubernetes", "aws", "azure", "troubleshooting", "help desk",
  "helpdesk", "ticketing", "customer service", "technical support", "software testing",
  "manual testing", "test cases", "bug reporting", "regression testing", "automation",
  "oop", "data structures", "algorithms", "figma", "photoshop", "powerpoint", "word",
  "communication", "problem solving", "problem-solving", "teamwork", "time management",
  "attention to detail", "analytical", "documentation", "sql queries", "vba", "macros",
];

const STOP = new Set(
  ("a an the and or but if then than that this these those with within without for from into onto of to in on at by be been being is are was were will would shall should can could may might must do does did done have has had our your you we they them their he she it its as per via etc role job position work working experience years year company team responsibilities requirements required preferred qualifications skill skills ability able strong excellent good great plus nice using use used including include ensures ensure support provide deliver develop implement maintain opportunities opportunity candidates candidate applicants applicant apply application hiring employer employers salary compensation benefits location onsite on-site hybrid remote time part full gender age equal opportunity").split(/\s+/)
);

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

function extractTitle(text: string): string | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 6)) {
    if (/^(job title|position|role)\s*[:\-]/i.test(line)) {
      return line.replace(/^(job title|position|role)\s*[:\-]\s*/i, "").trim();
    }
  }
  // Heuristic: the first short line that looks like a role title.
  const candidate = lines.find(
    (l) =>
      l.length > 5 &&
      l.length < 80 &&
      /(developer|engineer|analyst|support|tester|specialist|associate|administrator|designer|technician|representative|coordinator)/i.test(l) &&
      !/http|www\.|@/.test(l)
  );
  return candidate ?? null;
}

function extractCompany(text: string): string | null {
  const m = text.match(/^(?:company|employer)\s*[:\-]\s*(.+)$/im);
  return m ? m[1].trim().slice(0, 120) : null;
}

function extractSalary(text: string): { min: number | null; max: number | null; currency: string | null } {
  const php = /(?:php|₱)\s*([\d,]+(?:\.\d+)?)\s*(?:[-–to]+)\s*(?:php|₱)?\s*([\d,]+(?:\.\d+)?)/i.exec(text);
  if (php) {
    return {
      min: Number(php[1].replace(/,/g, "")),
      max: Number(php[2].replace(/,/g, "")),
      currency: "PHP",
    };
  }
  const single = /(?:php|₱)\s*([\d,]+)/i.exec(text);
  if (single) return { min: Number(single[1].replace(/,/g, "")), max: null, currency: "PHP" };
  return { min: null, max: null, currency: null };
}

function extractArrangement(text: string): string | null {
  const lower = text.toLowerCase();
  if (/\bwork[- ]from[- ]home\b|\bfully remote\b|\bremote\b/.test(lower)) return "remote";
  if (/\bhybrid\b/.test(lower)) return "hybrid";
  if (/\bon[- ]?site\b|\bin[- ]office\b|\bonsite\b/.test(lower)) return "on-site";
  return null;
}

function extractExperienceYears(text: string): number | null {
  const m = /(\d+)\s*\+?\s*(?:-\s*\d+\s*)?years?/i.exec(text);
  return m ? Number(m[1]) : null;
}

function extractEducation(text: string): string | null {
  const m = /(bachelor'?s?|bs|ba|bsc|associate'?s?|college degree|graduate of)[^\n.,;]{0,80}/i.exec(text);
  return m ? m[0].trim() : null;
}

/** Split the text into requirement-like lines and classify required vs preferred. */
function extractRequirementLines(text: string): {
  requirements: Array<{ text: string; kind: "required" | "preferred" }>;
  responsibilities: string[];
} {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/^[\s•\-*·▪●\d.)]+/, "").trim())
    .filter((l) => l.length > 8 && l.length < 220);

  const out: Array<{ text: string; kind: "required" | "preferred" }> = [];
  const responsibilities: string[] = [];
  const RESPONSIBILITY_VERB =
    /^(develop|support|maintain|handle|assist|create|test|document|resolve|manage|monitor|deliver|collaborate|provide|build|write|design|ensure|debug|deploy|analyze|work with|coordinate)/i;

  let section: "required" | "preferred" | "other" = "other";
  for (const line of lines) {
    if (/^(requirements?|qualifications?|must[- ]have|what you.?ll need|minimum qualifications?)/i.test(line)) {
      section = "required";
      continue;
    }
    if (/^(preferred|nice to have|nice-to-have|good to have|advantage|plus|desired)/i.test(line)) {
      section = "preferred";
      continue;
    }
    if (/^(responsibilities|duties|about the (role|job|company)|what you.?ll do|overview|benefits|we offer|perks)/i.test(line)) {
      section = "other";
      continue;
    }
    if (/^(job|position|company|location|salary|work (setup|arrangement|type))\s*:/i.test(line)) continue;

    // Responsibility lines are collected separately (never as "requirements").
    if (RESPONSIBILITY_VERB.test(line)) {
      if (responsibilities.length < 10) responsibilities.push(line);
      continue;
    }

    const kind: "required" | "preferred" =
      section === "preferred" || /\b(preferred|nice to have|good to have|advantage|plus)\b/i.test(line)
        ? "preferred"
        : "required";
    if (section !== "other" || /\b(experience|knowledge|familiar|proficien|ability|skill|degree|graduate|certif|understanding)\b/i.test(line)) {
      out.push({ text: line, kind });
    }
    if (out.length >= 40) break;
  }
  return { requirements: out, responsibilities };
}

function categorizeRequirement(text: string): JobRequirement["category"] {
  const lower = text.toLowerCase();
  if (/\b(degree|graduate|bachelor|college|course|education)\b/.test(lower)) return "education";
  if (/\b(certif|license|aws certified|comptia|tesda)\b/.test(lower)) return "certification";
  if (/\b(years?|experience)\b/.test(lower)) return "experience";
  if (/\b(communication|teamwork|attitude|willing|interpersonal|english)\b/.test(lower)) return "soft-skill";
  return "skill";
}

export function parseJobDescription(rawText: string): ParsedJobRequirements {
  const text = rawText.replace(/\r\n?/g, "\n");
  const salary = extractSalary(text);
  const { requirements: requirementLines, responsibilities } = extractRequirementLines(text);

  // Known skill vocabulary present anywhere in the posting.
  const lower = text.toLowerCase();
  const skillMentions = SKILL_VOCAB.filter((s) => lower.includes(s));

  const makeReq = (label: string, kind: "required" | "preferred"): JobRequirement => ({
    text: label,
    kind,
    category: categorizeRequirement(label),
    state: "unknown",
    matchedEvidence: null,
  });

  const requiredSkills = [
    ...requirementLines.filter((r) => r.kind === "required").map((r) => makeReq(r.text, "required")),
    ...skillMentions.map((s) => makeReq(s, "required")).filter((r) => !requirementLines.some((l) => l.text.toLowerCase().includes(r.text))),
  ];
  const preferredSkills = requirementLines.filter((r) => r.kind === "preferred").map((r) => makeReq(r.text, "preferred"));

  return {
    jobTitle: extractTitle(text),
    company: extractCompany(text),
    responsibilities: responsibilities.slice(0, 10),
    requiredSkills: requiredSkills.slice(0, 25),
    preferredSkills: preferredSkills.slice(0, 15),
    experienceYears: extractExperienceYears(text),
    education: extractEducation(text),
    certifications: requirementLines
      .filter((l) => categorizeRequirement(l.text) === "certification")
      .map((l) => l.text)
      .slice(0, 10),
    workArrangement: extractArrangement(text),
    location: (text.match(/location\s*[:\-]\s*([^\n]{3,60})/i)?.[1] ?? null)?.trim() ?? null,
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryCurrency: salary.currency,
  };
}

// ---------------------------------------------------------------------------
// Matching / classification
// ---------------------------------------------------------------------------

export interface MatchEvidence {
  resumeSkills: Set<string>;
  resumeText: string;
  profileSkills: Set<string>;
  profile: ProfileDto | null;
  resume: ResumeDocument | null;
}

export function collectEvidence(profile: ProfileDto | null, resume: ResumeDocument | null): MatchEvidence {
  const resumeSkills = new Set<string>();
  const profileSkills = new Set<string>();
  let resumeText = "";
  if (resume) {
    for (const s of resume.sections) {
      if (!s.visible) continue;
      if (s.type === "skills") {
        for (const item of s.items) {
          if (item.name.trim()) {
            resumeSkills.add(item.name.trim().toLowerCase());
            resumeText += ` ${item.name}`;
          }
        }
      } else if (s.type === "summary") {
        resumeText += ` ${s.text}`;
      } else {
        for (const item of s.items as Array<Record<string, unknown>>) {
          for (const v of Object.values(item)) {
            if (typeof v === "string") resumeText += ` ${v}`;
            else if (Array.isArray(v)) resumeText += ` ${(v as string[]).join(" ")}`;
          }
        }
      }
    }
  }
  if (profile) {
    for (const s of profile.technicalSkills) profileSkills.add(s.trim().toLowerCase());
    resumeText += ` ${profile.technicalSkills.join(" ")}`;
  }
  return { resumeSkills, resumeText: resumeText.toLowerCase(), profileSkills, profile, resume };
}

function classifyRequirement(req: JobRequirement, ev: MatchEvidence): JobRequirement {
  const needle = req.text.toLowerCase();
  const skillKey = SKILL_VOCAB.find((s) => needle.includes(s)) ?? tokenize(needle).slice(-3).join(" ");
  const inResume = ev.resumeSkills.has(skillKey) || ev.resumeText.includes(skillKey);
  const inProfile = ev.profileSkills.has(skillKey);

  // Generic words that must never count as "related evidence" on their own.
  const GENERIC_TOKENS = new Set([
    "experience", "knowledge", "skills", "skill", "work", "working", "good", "great",
    "familiar", "familiarity", "ability", "understanding", "years", "year", "plus",
    "related", "course", "graduate", "least", "with", "including", "proficiency",
    "proficient", "strong", "excellent", "basic", "minimum", "degree", "field",
  ]);

  // "Demonstrated" requires assessment evidence (Phase 3) — until then honest
  // states are self-reported/partial/missing.
  let state: RequirementState = "missing";
  let matchedEvidence: string | null = null;

  if (inResume) {
    state = "self-reported";
    matchedEvidence = "Listed in your resume";
  } else if (inProfile) {
    state = "self-reported";
    matchedEvidence = "Listed in your profile";
  } else {
    // Partial: token overlap with what the user has (e.g. "React" vs "React.js").
    const tokens = tokenize(needle);
    const partialHit = tokens.find(
      (t) => t.length > 4 && !GENERIC_TOKENS.has(t) && ev.resumeText.includes(t)
    );
    if (partialHit) {
      state = "partial";
      matchedEvidence = `Related evidence found ("${partialHit}") — not an exact match`;
    } else if (req.category === "experience" && ev.profile?.workExperienceYears != null) {
      const years = Number(/(\d+)/.exec(needle)?.[1] ?? 0);
      if (years > 0 && ev.profile.workExperienceYears >= years) {
        state = "self-reported";
        matchedEvidence = `Your profile lists ${ev.profile.workExperienceYears} year(s) of experience`;
      } else {
        state = "missing";
      }
    } else if (req.category === "education" && ev.profile?.courseDegree) {
      state = "self-reported";
      matchedEvidence = `Education on file: ${ev.profile.courseDegree}`;
    } else {
      state = "missing";
    }
  }
  return { ...req, state, matchedEvidence };
}

export interface JobMatchReport {
  compatibility: number; // 0..100
  required: JobRequirement[];
  preferred: JobRequirement[];
  matchedCount: number;
  requiredTotal: number;
  missingRequired: string[];
  missingKeywords: string[];
  transferableNotes: string[];
  negotiableNotes: string[];
  possibleDisqualifiers: string[];
  studyTopics: string[];
  resumeChanges: string[];
  disclaimer: string;
}

export function matchJob(parsed: ParsedJobRequirements, ev: MatchEvidence): JobMatchReport {
  const required = parsed.requiredSkills.map((r) => classifyRequirement(r, ev));
  const preferred = parsed.preferredSkills.map((r) => classifyRequirement(r, ev));

  const matched = (r: JobRequirement) => r.state === "demonstrated" || r.state === "self-reported";
  const requiredMatched = required.filter(matched);
  const requiredPartial = required.filter((r) => r.state === "partial");
  const missingRequired = required.filter((r) => r.state === "missing").map((r) => r.text);

  // Compatibility: required weigh 3, preferred weigh 1; partial counts half.
  const totalWeight = required.length * 3 + preferred.length * 1 || 1;
  const earned =
    requiredMatched.length * 3 + requiredPartial.length * 1.5 + preferred.filter(matched).length * 1;
  const compatibility = clamp(Math.round((earned / totalWeight) * 100), 0, 100);

  const missingKeywords = [...required, ...preferred]
    .filter((r) => r.state === "missing")
    .map((r) => r.text)
    .slice(0, 12);

  const studyTopics = missingRequired.slice(0, 6).map((t) => t);
  const resumeChanges = [
    ...(missingKeywords.length > 0
      ? [`If any of these are true for you, add the exact wording to your resume: ${missingKeywords.slice(0, 6).join(", ")}. Never list tools you have not used.`]
      : []),
    requiredPartial.length > 0
      ? `Clarify partial matches so recruiters see them: ${requiredPartial.slice(0, 3).map((r) => r.text).join("; ")}.`
      : "",
  ].filter(Boolean);

  const transferableNotes = requiredPartial.map(
    (r) => `"${r.text}" is partially covered by your background (${r.matchedEvidence ?? "related evidence"}).`
  );
  const negotiableNotes = preferred
    .filter((r) => r.state === "missing")
    .slice(0, 5)
    .map((r) => `"${r.text}" is a PREFERRED qualification — apply anyway if the required list is mostly covered.`);
  const possibleDisqualifiers = required
    .filter((r) => r.state === "missing" && (r.category === "education" || r.category === "certification" || (r.category === "experience" && parsed.experienceYears != null && parsed.experienceYears > 2)))
    .map((r) => r.text)
    .slice(0, 5);

  return {
    compatibility,
    required,
    preferred,
    matchedCount: requiredMatched.length + preferred.filter(matched).length,
    requiredTotal: required.length,
    missingRequired,
    missingKeywords,
    transferableNotes,
    negotiableNotes,
    possibleDisqualifiers,
    studyTopics,
    resumeChanges,
    disclaimer:
      "Compatibility is a transparent estimate from keyword and profile matching, not a hiring prediction. Employers weigh many factors this tool cannot see.",
  };
}
