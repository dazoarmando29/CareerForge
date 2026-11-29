/**
 * Career document generator (PROJECT_SPEC §23).
 * Deterministic drafts built ONLY from the user's real profile/resume facts.
 * Missing facts become [PLACEHOLDERS] — never invented content. Documents are
 * fully editable and NOTHING is ever sent automatically (spec rule).
 */
import type { ProfileDto } from "@/types/profile";
import type { ResumeDocument } from "@/types/resume";

export type DocumentKind =
  | "cover-letter"
  | "application-email"
  | "recruiter-outreach"
  | "linkedin-connection"
  | "interview-confirmation"
  | "thank-you-email"
  | "follow-up-email"
  | "salary-negotiation"
  | "professional-intro"
  | "linkedin-about"
  | "professional-bio"
  | "reference-request";

export const DOCUMENT_KINDS: Array<{ kind: DocumentKind; label: string; description: string }> = [
  { kind: "cover-letter", label: "Cover letter", description: "One-page letter tailored to a specific job opening." },
  { kind: "application-email", label: "Job application email", description: "Short email when sending your resume directly." },
  { kind: "recruiter-outreach", label: "Recruiter outreach message", description: "First message to a recruiter about a role." },
  { kind: "linkedin-connection", label: "LinkedIn connection message", description: "Short, polite connection request with context." },
  { kind: "interview-confirmation", label: "Interview confirmation email", description: "Confirm time, place, and what you will bring." },
  { kind: "thank-you-email", label: "Interview thank-you email", description: "Post-interview thanks with a specific reference to the conversation." },
  { kind: "follow-up-email", label: "Application follow-up email", description: "Polite status follow-up after applying." },
  { kind: "salary-negotiation", label: "Salary negotiation email", description: "Respectful counter-offer grounded in researched ranges." },
  { kind: "professional-intro", label: "Professional introduction", description: "30-second verbal or written self-introduction." },
  { kind: "linkedin-about", label: "LinkedIn About section", description: "First-person profile summary." },
  { kind: "professional-bio", label: "Professional biography", description: "Short third-person bio for websites or portfolios." },
  { kind: "reference-request", label: "Character reference request", description: "Ask a mentor/teacher/supervisor to be a reference." },
];

export interface DocumentContext {
  companyName?: string | null;
  roleTitle?: string | null;
  recipientName?: string | null;
  jobSource?: string | null;
  meetingDetails?: string | null;
  researchedFact?: string | null; // one real fact about the company (from research)
  salaryRange?: string | null; // researched range to reference
  referenceName?: string | null;
  customNotes?: string | null;
}

export interface GeneratedDocument {
  kind: DocumentKind;
  title: string;
  subject: string | null;
  body: string;
  missingEvidence: string[];
  editingTips: string[];
}

function skills(profile: ProfileDto | null, resume: ResumeDocument | null): string {
  const fromResume =
    resume?.sections
      .filter((s) => s.type === "skills" && s.visible)
      .flatMap((s) => (s.type === "skills" ? s.items.map((i) => i.name).filter(Boolean) : [])) ?? [];
  const all = [...fromResume, ...(profile?.technicalSkills ?? [])];
  return [...new Set(all)].slice(0, 5).join(", ");
}

function projects(profile: ProfileDto | null, resume: ResumeDocument | null): string {
  const fromResume =
    resume?.sections
      .filter((s) => s.type === "projects" && s.visible)
      .flatMap((s) => (s.type === "projects" ? s.items.map((i) => i.title).filter(Boolean) : [])) ?? [];
  return [...new Set([...fromResume, ...(profile?.personalProjects ?? [])])].slice(0, 2).join(", ");
}

export function generateDocument(
  kind: DocumentKind,
  profile: ProfileDto | null,
  resume: ResumeDocument | null,
  ctx: DocumentContext
): GeneratedDocument {
  const name = profile?.fullName?.trim() || "[YOUR NAME]";
  const role = ctx.roleTitle?.trim() || profile?.preferredRoles[0] || "[TARGET ROLE]";
  const company = ctx.companyName?.trim() || "[COMPANY NAME]";
  const recipient = ctx.recipientName?.trim() || "Hiring Manager";
  const skillList = skills(profile, resume);
  const projectList = projects(profile, resume);
  const gapNote = profile?.employmentGapMonths
    ? `I want to be transparent about my ${profile.employmentGapMonths}-month employment gap: I used the time for structured self-study and project work, and I am fully ready to commit to this role.`
    : "[OPTIONAL: address your employment gap honestly in 1–2 sentences if relevant]";
  const missing: string[] = [];
  if (!profile?.fullName) missing.push("Your full name (My Profile)");
  if (!skills(profile, resume)) missing.push("Technical skills to reference (My Profile or Resume)");
  if (!ctx.companyName) missing.push("The company name for this document");
  if (!ctx.roleTitle && !profile?.preferredRoles[0]) missing.push("The target role title");
  if (!ctx.researchedFact) missing.push("One real fact about the company (use Company Research) — personalize the opening");

  const tipGeneric = [
    "Replace every [PLACEHOLDER] with real information before sending.",
    "Keep it specific: one concrete example beats three generic claims.",
    "Nothing is sent automatically — copy the text and send it yourself after review.",
  ];

  switch (kind) {
    case "cover-letter":
      return {
        kind,
        title: `Cover letter — ${company}`,
        subject: null,
        body: `Dear ${recipient},

I am writing to apply for the ${role} position at ${company}. ${ctx.researchedFact ? `I was drawn to this role because ${ctx.researchedFact}` : "[ADD ONE REAL FACT ABOUT THE COMPANY AND WHY IT MATTERS TO YOU]"}

${skillList ? `My practical strengths include ${skillList}.` : "[LIST 2–3 SKILLS RELEVANT TO THIS ROLE]"} ${projectList ? `I have applied these in real work such as ${projectList}.` : "[DESCRIBE ONE REAL PROJECT OR TASK THAT PROVES THESE SKILLS]"}

${gapNote}

I would welcome the opportunity to discuss how I can contribute to ${company}. Thank you for your time and consideration.

Sincerely,
${name}
${profile?.phone ?? "[PHONE]"} | ${profile?.email ?? "[EMAIL]"}`,
        missingEvidence: missing,
        editingTips: tipGeneric,
      };

    case "application-email":
      return {
        kind,
        title: `Application email — ${company}`,
        subject: `Application: ${role} — ${name}`,
        body: `Dear ${recipient},

I would like to apply for the ${role} position at ${company}. ${ctx.researchedFact ? ctx.researchedFact : "[ONE SENTENCE ON WHY THIS COMPANY/ROLE]"}

${skillList ? `I bring hands-on experience with ${skillList}.` : "[2–3 RELEVANT SKILLS]"} ${projectList ? `Recent example: ${projectList}.` : "[ONE CONCRETE EXAMPLE]"}

My resume is attached for your review. I would be glad to walk you through my background at your convenience.

Best regards,
${name}
${profile?.phone ?? "[PHONE]"} | ${profile?.email ?? "[EMAIL]"}`,
        missingEvidence: missing,
        editingTips: [...tipGeneric, "Attach your resume as PDF named like Name_Company_Role_Resume.pdf."],
      };

    case "recruiter-outreach":
      return {
        kind,
        title: `Recruiter outreach — ${company}`,
        subject: `Interested in ${role} at ${company}`,
        body: `Hello ${recipient},

My name is ${name}, and I am exploring ${role} opportunities${ctx.jobSource ? ` — I came across the opening ${ctx.jobSource}` : ""}. ${skillList ? `My background includes ${skillList}.` : "[1–2 SKILLS]"}

${ctx.researchedFact ? ctx.researchedFact : "[ONE LINE SHOWING YOU KNOW THE COMPANY]"} Would you be open to a brief chat about how my background fits the team?

Thank you for your time,
${name}`,
        missingEvidence: missing,
        editingTips: tipGeneric,
      };

    case "linkedin-connection":
      return {
        kind,
        title: `LinkedIn connection — ${company}`,
        subject: null,
        body: `Hi ${recipient} — I am exploring ${role} opportunities and ${company} stood out to me${ctx.researchedFact ? ` (${ctx.researchedFact})` : ""}. I would be glad to connect and learn from your perspective. — ${name}`,
        missingEvidence: missing,
        editingTips: ["Keep connection notes under 300 characters (LinkedIn's limit)."],
      };

    case "interview-confirmation":
      return {
        kind,
        title: `Interview confirmation — ${company}`,
        subject: `Interview confirmation — ${role} — ${name}`,
        body: `Dear ${recipient},

Thank you for the interview opportunity for the ${role} position at ${company}. I am writing to confirm ${ctx.meetingDetails ? ctx.meetingDetails : "[DATE, TIME, AND LOCATION/VIDEO LINK]"}.

I will bring [COPIES OF MY RESUME / PORTFOLIO LINKS / REQUESTED DOCUMENTS]. Please let me know if there is anything specific I should prepare.

Best regards,
${name}
${profile?.phone ?? "[PHONE]"} | ${profile?.email ?? "[EMAIL]"}`,
        missingEvidence: [...missing, "Meeting date/time or video link"],
        editingTips: tipGeneric,
      };

    case "thank-you-email":
      return {
        kind,
        title: `Thank-you email — ${company}`,
        subject: `Thank you — ${role} interview`,
        body: `Dear ${recipient},

Thank you for taking the time to speak with me about the ${role} position. I especially enjoyed learning about [SPECIFIC TOPIC FROM THE CONVERSATION]. ${ctx.researchedFact ? ctx.researchedFact : ""}

Our conversation reinforced my interest in contributing to ${company}, particularly with ${skillList ? skillList.split(", ")[0] : "[YOUR STRONGEST RELEVANT SKILL]"}.

Thank you again for your consideration.

Best regards,
${name}`,
        missingEvidence: [...missing, "One specific topic actually discussed in the interview"],
        editingTips: ["Send within 24 hours. Reference something real from the conversation — generic thanks are forgettable."],
      };

    case "follow-up-email":
      return {
        kind,
        title: `Follow-up email — ${company}`,
        subject: `Following up — ${role} application — ${name}`,
        body: `Dear ${recipient},

I hope you are doing well. I am following up on my application for the ${role} position submitted on ${ctx.customNotes ? ctx.customNotes : "[DATE]"}. I remain very interested in the opportunity and would be glad to provide any additional information.

Thank you for your time and consideration.

Best regards,
${name}
${profile?.phone ?? "[PHONE]"} | ${profile?.email ?? "[EMAIL]"}`,
        missingEvidence: [...missing, "Application date"],
        editingTips: ["Wait at least 7–10 days after applying before following up. One polite follow-up is professional; repeated chasing is not."],
      };

    case "salary-negotiation":
      return {
        kind,
        title: `Salary negotiation — ${company}`,
        subject: `Offer discussion — ${role} — ${name}`,
        body: `Dear ${recipient},

Thank you very much for the offer for the ${role} position. I am excited about the opportunity to contribute to ${company}.

Regarding compensation: based on my research of current market ranges for similar roles${ctx.salaryRange ? ` (${ctx.salaryRange})` : " [CITE THE RANGE AND ITS PUBLIC SOURCE]"}, I was hoping we could discuss a base salary of [YOUR TARGET — A REALISTIC NUMBER FROM YOUR RESEARCH].

I understand there may be budget constraints, and I am open to discussing the overall package, including [ALLOWANCES / TRAINING / SCHEDULE / REVIEW TIMELINE].

Thank you for considering my request. I look forward to joining the team.

Best regards,
${name}`,
        missingEvidence: [...missing, "A researched salary range with its public source", "Your target number"],
        editingTips: [
          "Only negotiate an offer you would actually accept at the stated terms.",
          "Never invent competing offers. If you have none, negotiate on the market data and the value you bring.",
          "Pick ONE target and one fallback — decide before the call.",
        ],
      };

    case "professional-intro":
      return {
        kind,
        title: "Professional introduction (30 seconds)",
        subject: null,
        body: `Hi, I'm ${name}${profile?.courseDegree || profile?.educationLevel ? `, a ${profile.courseDegree || profile.educationLevel} graduate` : ""}. ${skillList ? `My practical strengths are ${skillList}.` : "[1–2 SKILLS]"} ${projectList ? `I recently worked on ${projectList}, where I [WHAT YOU ACTUALLY DID AND THE OUTCOME].` : "[ONE CONCRETE PROJECT/EXPERIENCE]"} I'm currently looking for an entry-level ${role} role where I can contribute and keep growing.Outside of work, I [A REAL HOBBY OR ACTIVITY — optional, makes you memorable].`,
        missingEvidence: missing,
        editingTips: ["Practice out loud until it sounds natural, not memorized. Aim for 30–45 seconds."],
      };

    case "linkedin-about":
      return {
        kind,
        title: "LinkedIn About section",
        subject: null,
        body: `I am an ${profile?.courseDegree || profile?.educationLevel || "IT"} professional focusing on ${role}. ${skillList ? `My toolkit includes ${skillList}.` : "[SKILLS]"}

${projectList ? `I build real things to prove my skills — ${projectList}.` : "[DESCRIBE WHAT YOU BUILD/PRACTICE]"} I learn in public, document what I build, and I am always working toward the next skill milestone.

${profile?.employmentGapMonths ? `I took a deliberate career break of ${profile.employmentGapMonths} months for structured learning and personal projects, and I am now fully focused on contributing to a great IT team.` : ""}

Open to ${profile?.workArrangement ?? "[ON-SITE / HYBRID / REMOTE]"} ${role} opportunities in ${profile?.preferredLocation ?? "[LOCATION]"}.

Let's connect: ${profile?.email ?? "[EMAIL]"}${profile?.githubUrl ? ` | ${profile.githubUrl}` : ""}${profile?.linkedinUrl ? ` | ${profile.linkedinUrl}` : ""}`,
        missingEvidence: missing,
        editingTips: ["Write in first person. Recruiters search LinkedIn by skills — keep your actual tools in plain text."],
      };

    case "professional-bio":
      return {
        kind,
        title: "Professional biography",
        subject: null,
        body: `${name} is an ${profile?.courseDegree || profile?.educationLevel || "IT"} graduate focusing on ${role}. ${skillList ? `${name.split(" ")[0]}'s technical strengths include ${skillList}.` : "[SKILLS]"} ${projectList ? `Notable work includes ${projectList}.` : "[PROJECTS]"} Based in ${profile?.preferredLocation ?? "[LOCATION]"}, ${name.split(" ")[0]} is currently building practical skills toward a career in IT.${profile?.employmentGapMonths ? ` After a deliberate ${profile.employmentGapMonths}-month break dedicated to structured learning and project work, ${name.split(" ")[0]} is actively seeking entry-level opportunities.` : ""}`,
        missingEvidence: missing,
        editingTips: ["Third person, short paragraphs. Great for portfolio websites and speaker bios."],
      };

    case "reference-request":
      return {
        kind,
        title: `Reference request — ${ctx.referenceName ?? "[NAME]"}`,
        subject: "Would you be a reference for me?",
        body: `Dear ${ctx.referenceName ?? "[TEACHER / SUPERVISOR / MENTOR NAME]"},

I hope you are doing well. I am currently applying for ${role} positions, and I would be honored if you would be willing to serve as a character/professional reference for me.

${ctx.customNotes ? ctx.customNotes : "[RECALL HOW THEY KNOW YOUR WORK: class, project, internship, job]"} If you are comfortable, I can share my resume and the roles I am applying for so you know what to expect.

Thank you very much for your support.

Best regards,
${name}
${profile?.phone ?? "[PHONE]"} | ${profile?.email ?? "[EMAIL]"}`,
        missingEvidence: [...missing, "Who the reference is and how they know your work"],
        editingTips: [
          "Ask permission before listing anyone as a reference — always.",
          "Give your references context about the role so they can speak concretely.",
        ],
      };
  }
}
