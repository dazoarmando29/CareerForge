/**
 * Example-answer scaffolding (PROJECT_SPEC §11).
 * Example answers are assembled ONLY from the user's real profile fields.
 * Where evidence is missing, the output names what to provide instead of
 * inventing experience — never fabricate (AGENTS.md ground rule).
 */
import type { ProfileDto } from "@/types/profile";
import type { BankQuestion, GapAnswerVariant } from "@/types/interview";

export interface SuggestedAnswer {
  /** null when not enough real information exists to build an honest example. */
  text: string | null;
  missingEvidence: string[];
  guidance: string;
}

function join(list: string[], limit = 4): string | null {
  const clean = list.filter((s) => s.trim());
  if (clean.length === 0) return null;
  return clean.slice(0, limit).join(", ");
}

/**
 * Builds an honest example answer for a bank question from profile data.
 * The result may be null — that is by design: a template with no real facts
 * would be a fabrication.
 */
export function suggestAnswer(profile: ProfileDto | null, question: BankQuestion): SuggestedAnswer {
  const missing: string[] = [];
  if (!profile) {
    return {
      text: null,
      missingEvidence: ["Complete My Profile so example answers can be built from your real background."],
      guidance: question.answerStructure,
    };
  }

  const skills = join(profile.technicalSkills);
  if (!skills) missing.push("technical skills you actually have");
  const education = profile.courseDegree || profile.educationLevel;
  const projects = join(profile.personalProjects, 2);
  const certs = join(profile.certifications, 2);
  const gapMonths = profile.employmentGapMonths;

  switch (question.category) {
    case "introduction": {
      const parts: string[] = [];
      if (education) parts.push(`I am a ${education} graduate${profile.graduationDate ? ` (${profile.graduationDate})` : ""}.`);
      else missing.push("your course or degree");
      if (skills) parts.push(`My practical strengths are ${skills}.`);
      if (projects) parts.push(`I have applied these in real work such as ${projects}.`);
      else missing.push("one concrete project or task you actually did");
      const target = profile.preferredRoles[0];
      parts.push(
        target
          ? `I am looking for an entry-level ${target} role where I can contribute these skills and keep learning.`
          : "I am looking for an entry-level IT role where I can contribute these skills and keep learning."
      );
      return {
        text: parts.join(" "),
        missingEvidence: missing,
        guidance: "Keep this under 60 seconds. Practice until it sounds like you, not a script.",
      };
    }
    case "gap": {
      return {
        text: null,
        missingEvidence: [
          "Only you know what you truly did during the gap — describe it truthfully (study, projects, family or health responsibilities, job search).",
        ],
        guidance:
          "Use the Employment Gap module to build truthful variants. Never invent freelance work or dates.",
      };
    }
    case "motivation": {
      const role = profile.preferredRoles[0];
      const parts = [
        role ? `I am targeting ${role} positions` : "I am targeting entry-level IT positions",
        profile.preferredIndustries.length > 0
          ? `in ${profile.preferredIndustries.slice(0, 2).join(" or ")}.`
          : ".",
      ];
      if (skills) parts.push(`What I can bring is real hands-on ability in ${skills}.`);
      return {
        text: parts.join(" "),
        missingEvidence: [...missing, "one specific fact about THIS company (fill after Company Research)"],
        guidance: question.answerStructure,
      };
    }
    case "fit": {
      const parts: string[] = [];
      if (skills) parts.push(`Based on my actual experience, my main strengths for this role are ${skills}.`);
      else missing.push("technical skills you can demonstrate");
      if (projects) parts.push(`For example, I completed ${projects}.`);
      if (certs) parts.push(`I also hold ${certs}.`);
      return {
        text: parts.length > 0 ? `${parts.join(" ")} I learn quickly and communicate clearly when I need help.` : null,
        missingEvidence: missing,
        guidance: question.answerStructure,
      };
    }
    case "self-assessment": {
      return {
        text: null,
        missingEvidence: [
          "Strengths and weaknesses must be your own self-assessment — write 2 real strengths with examples and 1 real weakness plus how you manage it.",
        ],
        guidance: question.answerStructure,
      };
    }
    default: {
      return {
        text: null,
        missingEvidence: [
          "This question needs your own real example (STAR: Situation, Task, Action, Result).",
        ],
        guidance: question.answerStructure,
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Employment gap truthful answer variants (spec §18)
// ---------------------------------------------------------------------------

export interface GapContext {
  gapMonths: number | null;
  /** Real activities the user reported doing during the gap. */
  activities: string[];
  /** Real skills practiced/learned during the gap. */
  learnedSkills: string[];
  targetRole: string | null;
  currentStep: string; // e.g. "completing a portfolio project"
}

/**
 * Produces truthful answer variants for explaining an employment gap.
 * Placeholders in square brackets mark facts only the user can supply.
 */
export function buildGapVariants(ctx: GapContext): GapAnswerVariant[] {
  const period = ctx.gapMonths ? `about ${ctx.gapMonths} months` : "this period";
  const activities = ctx.activities.filter((a) => a.trim());
  const learned = ctx.learnedSkills.filter((s) => s.trim());
  const role = ctx.targetRole ?? "an IT role";

  const whatIDid = activities.length > 0
    ? `During that time I ${activities.map((a) => a.toLowerCase()).join(", and I ")}`
    : "[DESCRIBE WHAT YOU ACTUALLY DID: study, projects, family or health responsibilities, job search — pick what is true]";
  const learning = learned.length > 0
    ? `I kept my skills fresh — for example ${learned.join(", ")}.`
    : "[ADD ONE REAL SKILL YOU PRACTICED DURING THE GAP]";
  const now = ctx.currentStep.trim()
    ? `Right now I am ${ctx.currentStep.trim()}, and I am applying for ${role} positions.`
    : `Right now I am actively preparing and applying for ${role} positions.`;

  return [
    {
      id: "short",
      label: "Short recruiter answer (screening call)",
      text: `I took ${period} away from formal employment. ${whatIDid}. ${learning} ${now}`,
      missingEvidence: activities.length > 0 ? [] : ["what you actually did during the gap"],
    },
    {
      id: "corporate",
      label: "Professional corporate answer",
      text: `To be transparent, I have a gap of ${period} on my resume. I made deliberate use of that time: ${whatIDid.toLowerCase()}. I treated it as a period of structured preparation rather than downtime — ${learning.toLowerCase()} I am now fully ready to commit to ${role}, and this position is a strong match for the direction I have been working toward.`,
      missingEvidence: activities.length > 0 && learned.length > 0 ? [] : ["gap activities", "skills practiced"],
    },
    {
      id: "detailed",
      label: "Detailed interview answer (with reflection)",
      text: `I want to be open about the gap of ${period}. ${whatIDid}. There were real reasons behind it, and I chose to use the time productively instead of stepping away completely. ${learning} The experience also taught me [ADD WHAT THE PERIOD TAUGHT YOU: discipline, self-study habits, perspective]. What matters is that today I am prepared, motivated, and applying specifically for ${role} because it fits the skills I have been building.`,
      missingEvidence: [
        ...(activities.length > 0 ? [] : ["what you actually did during the gap"]),
        "one honest lesson the period taught you",
      ],
    },
    {
      id: "conversational",
      label: "Natural conversational answer",
      text: `Honestly, it was ${period} where I stepped back from formal work. ${whatIDid}. I kept learning on my own — ${learned.length > 0 ? learned.join(" and ") : "[mention something real you practiced]"} — and now I am ready to get back into ${role} work. That is actually why I applied here.`,
      missingEvidence: activities.length > 0 ? [] : ["a plain-language description of your gap"],
    },
  ];
}
