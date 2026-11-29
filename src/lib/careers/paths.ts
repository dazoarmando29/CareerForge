/**
 * Career path recommendation engine (PROJECT_SPEC §16).
 * Compatibility is computed from real evidence only (profile skills, resume,
 * assessment topic scores). Salary figures are NEVER hardcoded here — users are
 * pointed to public sources with dates, per spec §24/§16. Preparation estimates
 * carry explicit assumptions.
 */
import { clamp } from "@/lib/utils";

export interface CareerPath {
  id: string;
  title: string;
  family: "support" | "development" | "qa" | "data" | "network" | "operations";
  description: string;
  /** Skills that genuinely matter for entry into this role. */
  coreSkills: string[];
  /** Helpful but not blocking at entry level. */
  niceToHave: string[];
  entryRequirements: string[];
  /** Topics to study, in recommended order. */
  roadmapTopics: string[];
  projectIdeas: string[];
  /** How the estimate is derived — always shown to the user. */
  prepWeeks: { fullTime: number; partTime: number; assumptions: string };
  salaryNote: string;
}

const SALARY_NOTE =
  "No salary figures are hardcoded in this app. Check current, dated public sources: JobStreet/Kalibrr postings, PSA wage statistics, and the employer's own listing. Treat any figure as a range that changes by city and company.";

function prep(fullTime: number, assumptions: string): CareerPath["prepWeeks"] {
  return { fullTime, partTime: Math.round(fullTime * 1.8), assumptions };
}

export const CAREER_PATHS: CareerPath[] = [
  {
    id: "it-support-specialist",
    title: "IT Support Specialist",
    family: "support",
    description: "Front-line troubleshooting for hardware, software, and accounts in an organization.",
    coreSkills: ["windows troubleshooting", "hardware basics", "networking basics", "active directory basics", "ticketing", "customer service"],
    niceToHave: ["itil basics", "office 365 administration", "powershell basics"],
    entryRequirements: [
      "Demonstrated troubleshooting method (even from personal/lab work)",
      "Clear English communication with non-technical users",
      "Any IT degree, TESDA course, or support certification helps but is often substitutable with projects",
    ],
    roadmapTopics: ["hardware & peripherals", "windows troubleshooting", "networking fundamentals (TCP/IP, DNS, DHCP)", "active directory fundamentals", "help desk workflows & ticketing", "basic security awareness"],
    projectIdeas: ["Personal help desk ticketing system", "Home lab: break and fix Windows + document every step", "Knowledge base of 20 common fixes you authored"],
    prepWeeks: prep(8, "Assumes 25-30 study hours/week starting from basic computer literacy; faster with prior help desk exposure."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "technical-support-representative",
    title: "Technical Support Representative",
    family: "support",
    description: "Voice/chat support for products or services, common in BPO and tech services companies.",
    coreSkills: ["customer service", "troubleshooting basics", "clear spoken english", "ticket documentation", "product knowledge building"],
    niceToHave: ["second language", "salesforce/service cloud basics"],
    entryRequirements: [
      "Comfortable speaking English in calls (practice matters more than accent)",
      "Typing accuracy and basic computer navigation",
      "Willingness to work shifting schedules (typical in BPO)",
    ],
    roadmapTopics: ["call flow & de-escalation", "troubleshooting scripts (scope → isolate → resolve)", "English for support conversations", "CRM/ticket tool basics", "security awareness (phishing, social engineering)"],
    projectIdeas: ["Practice 10 recorded mock support calls", "Write 15 sample ticket notes from practice scenarios"],
    prepWeeks: prep(4, "Assumes daily English speaking practice is included; communication readiness dominates the timeline."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "help-desk-analyst",
    title: "Help Desk Analyst",
    family: "support",
    description: "Internal IT support: accounts, devices, access, and first-line incidents.",
    coreSkills: ["windows troubleshooting", "active directory basics", "office 365 basics", "ticketing", "networking basics"],
    niceToHave: ["powershell basics", "mdm/intune familiarity"],
    entryRequirements: ["Structured troubleshooting", "Documentation habits", "Patience with repeated issues"],
    roadmapTopics: ["user account management (AD users/groups)", "email & productivity suite support", "incident vs request handling", "SLA basics", "escalation paths"],
    projectIdeas: ["Set up a home domain-like lab (Windows Server evaluation + users/groups)", "Write an SOP for 5 common requests"],
    prepWeeks: prep(6, "Assumes access to a Windows environment to practice account management tasks."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "junior-software-developer",
    title: "Junior Software Developer",
    family: "development",
    description: "Builds and maintains application features under supervision.",
    coreSkills: ["programming fundamentals", "one backend or frontend language", "git", "sql basics", "debugging", "oop basics"],
    niceToHave: ["rest apis", "testing basics", "docker basics", "framework familiarity (react, laravel, spring…)"],
    entryRequirements: [
      "Portfolio of 2-3 real projects you can explain line by line",
      "Version control habits (meaningful commits, branches)",
      "Ability to read errors and debug systematically",
    ],
    roadmapTopics: ["language fundamentals", "oop concepts", "data structures basics", "git workflow", "SQL & data modeling", "REST APIs", "testing fundamentals"],
    projectIdeas: ["Full-stack CRUD app (e.g. inventory system) with auth", "API integration project with error handling", "Contribute a small fix to an open-source repo"],
    prepWeeks: prep(12, "Assumes 25-30 hours/week from basic programming; longer without prior code experience. Portfolio depth matters more than calendar time."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "junior-web-developer",
    title: "Junior Web Developer",
    family: "development",
    description: "Builds websites and web apps — common entry point in Philippine IT companies.",
    coreSkills: ["html", "css", "javascript", "git", "responsive layouts", "basic sql"],
    niceToHave: ["react", "php/laravel", "wordpress", "figma-to-html"],
    entryRequirements: ["Live portfolio site with 2+ projects", "Mobile-responsive work", "Basic SEO/accessibility awareness"],
    roadmapTopics: ["semantic HTML & forms", "CSS layouts (flexbox, grid)", "JavaScript DOM & fetch", "git & deployment", "a backend option (PHP or Node)", "performance & accessibility basics"],
    projectIdeas: ["Portfolio website (deployed)", "Business landing page from a design", "Small app using a public API"],
    prepWeeks: prep(10, "Assumes daily hands-on coding, not just video watching; deployment experience included."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "frontend-developer",
    title: "Frontend Developer",
    family: "development",
    description: "Specializes in user interfaces, component architecture, and browser behavior.",
    coreSkills: ["html", "css", "javascript", "react", "git", "responsive design", "rest apis"],
    niceToHave: ["typescript", "state management", "css frameworks", "testing library"],
    entryRequirements: ["Component-based portfolio projects", "Understanding of async JavaScript", "Eye for UI detail"],
    roadmapTopics: ["modern JavaScript (ES6+)", "React fundamentals & hooks", "forms & validation", "API integration & loading states", "accessibility", "build tooling basics"],
    projectIdeas: ["Dashboard UI with charts and filters", "E-commerce front end with cart state", "Accessible component library"],
    prepWeeks: prep(12, "Assumes solid HTML/CSS/JS before starting React."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "backend-developer",
    title: "Backend Developer",
    family: "development",
    description: "Builds server-side logic, databases, and APIs.",
    coreSkills: ["backend language (java, c#, php, node, python)", "sql", "rest apis", "git", "authentication basics", "debugging"],
    niceToHave: ["docker", "caching", "message queues", "cloud basics"],
    entryRequirements: ["API you designed and documented", "Database schema you modeled", "Security basics (hashing, validation)"],
    roadmapTopics: ["language + framework fundamentals", "relational modeling", "REST design", "auth & sessions", "error handling & logging", "deployment basics"],
    projectIdeas: ["Documented REST API with auth and tests", "Data import/export service", "Integrate a payment or email provider in sandbox mode"],
    prepWeeks: prep(14, "Assumes prior basic programming; includes database and API depth."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "software-qa-tester",
    title: "Software QA Tester",
    family: "qa",
    description: "Manual testing of applications: test design, execution, and bug reporting.",
    coreSkills: ["test case creation", "bug reporting", "sdlc/stlc", "regression testing", "sql basics", "attention to detail"],
    niceToHave: ["api testing (postman)", "jira", "automation basics (selenium)", "agile/scrum"],
    entryRequirements: ["A testing portfolio: test cases + bug reports for a real app", "ISTQB CTFL helps but portfolio proves skill", "Clear written English"],
    roadmapTopics: ["testing principles & STLC", "test techniques (equivalence, boundary)", "bug lifecycle & reporting", "regression & smoke strategy", "SQL for data verification", "API testing basics"],
    projectIdeas: ["Test any public website: write 25 test cases + 5 bug reports", "Postman collection testing a public API", "Test plan for your own project"],
    prepWeeks: prep(6, "Assumes daily written practice producing real test artifacts, not just reading theory."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "qa-analyst",
    title: "QA Analyst",
    family: "qa",
    description: "Owns test strategy, process quality, and deeper analysis than execution alone.",
    coreSkills: ["test design", "test planning", "requirements analysis", "sql", "api testing", "agile"],
    niceToHave: ["automation frameworks", "performance testing basics", "istqb advanced"],
    entryRequirements: ["Evidence of planning (test strategy docs)", "Root-cause thinking beyond logging bugs"],
    roadmapTopics: ["risk-based testing", "test estimation", "requirements reviews", "defect metrics", "automation awareness"],
    projectIdeas: ["Full test plan with traceability matrix", "Defect analysis report with metrics"],
    prepWeeks: prep(10, "Builds on manual tester fundamentals."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "data-analyst",
    title: "Data Analyst",
    family: "data",
    description: "Turns data into insights using SQL, spreadsheets, and visualization.",
    coreSkills: ["sql", "excel", "data cleaning", "data visualization", "statistics basics", "analytical thinking"],
    niceToHave: ["power bi", "python (pandas)", "tableau", "storytelling with data"],
    entryRequirements: ["Portfolio of 2-3 analyses with real (or realistic, clearly labeled) datasets", "Ability to explain findings to non-technical stakeholders"],
    roadmapTopics: ["SQL querying & joins", "Excel analysis (pivot tables, lookups)", "statistics fundamentals", "data cleaning workflows", "Power BI / dashboards", "presenting insights"],
    projectIdeas: ["Sales dashboard from a public dataset", "Data cleaning case study with documented decisions", "SQL analysis project with business questions"],
    prepWeeks: prep(10, "Assumes spreadsheet comfort already; SQL and statistics from scratch."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "business-analyst",
    title: "Business Analyst",
    family: "data",
    description: "Bridges business needs and technical teams: requirements, process, and documentation.",
    coreSkills: ["requirements elicitation", "process mapping", "documentation", "communication", "basic sql", "stakeholder management"],
    niceToHave: ["uml/bpmn", "jira/confluence", "basic prototyping (figma)"],
    entryRequirements: ["Writing samples: BRD/user stories", "Facilitation practice (interviewing real users helps)"],
    roadmapTopics: ["requirements engineering", "use cases & user stories", "process modeling", "data basics for BAs", "presentation skills"],
    projectIdeas: ["Write a BRD for a real small business problem", "User story map with acceptance criteria"],
    prepWeeks: prep(8, "Assumes strong English communication base; writing volume is the main workload."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "application-support-analyst",
    title: "Application Support Analyst",
    family: "support",
    description: "Supports business applications: incident analysis, SQL checks, and developer liaison.",
    coreSkills: ["sql", "troubleshooting", "ticketing", "reading logs", "communication", "basic scripting"],
    niceToHave: ["linux basics", "python/bash scripting", "monitoring tools"],
    entryRequirements: ["Can investigate data issues in SQL", "Can read an error log calmly under time pressure"],
    roadmapTopics: ["log reading & triage", "SQL for investigation", "incident severity & SLAs", "runbook discipline", "basic scripting for repetitive checks"],
    projectIdeas: ["Build a mini incident runbook", "SQL queries for common support investigations"],
    prepWeeks: prep(8, "Assumes support fundamentals plus SQL practice."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "network-support-specialist",
    title: "Network Support Specialist",
    family: "network",
    description: "Maintains and troubleshoots network connectivity and devices.",
    coreSkills: ["networking fundamentals", "ip addressing & subnetting", "dns/dhcp", "troubleshooting tools (ping, tracert, nslookup)", "network documentation"],
    niceToHave: ["cisco/cli basics", "vpn/firewall basics", "network+ or ccna"],
    entryRequirements: ["Subnetting fluency (practice daily)", "Structured network troubleshooting"],
    roadmapTopics: ["OSI/TCP-IP models", "subnetting drills", "switching & routing basics", "wireless basics", "network security fundamentals"],
    projectIdeas: ["Document a home/small-office network end to end", "Packet analysis lab with Wireshark"],
    prepWeeks: prep(10, "Includes daily subnetting drills; certifications optional but helpful."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "systems-administrator",
    title: "Systems Administrator",
    family: "operations",
    description: "Maintains servers, accounts, backups, and reliability of internal systems.",
    coreSkills: ["windows server basics", "linux basics", "active directory", "backup concepts", "scripting basics", "monitoring basics"],
    niceToHave: ["virtualization", "cloud (azure/aws) fundamentals", "group policy"],
    entryRequirements: ["Lab experience with servers (evaluation licenses are free)", "Automation instinct (scripts over repetition)"],
    roadmapTopics: ["user & group management", "file permissions & shares", "backup & restore practice", "baselining & monitoring", "patch management", "scripting (PowerShell/bash)"],
    projectIdeas: ["Home lab: domain, file server, backup schedule", "Automate account creation with a script"],
    prepWeeks: prep(12, "Assumes a home lab; hands-on hours dominate the estimate."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "junior-cybersecurity-analyst",
    title: "Junior Cybersecurity Analyst",
    family: "network",
    description: "Monitors, triages, and helps defend systems and data.",
    coreSkills: ["security fundamentals", "networking", "linux basics", "log analysis", "incident basics", "attention to detail"],
    niceToHave: ["siem basics (splunk/wazuh)", "python basics", "security+ / blue team level 1 paths"],
    entryRequirements: ["Home lab or tryhackme/HTB progress you can discuss", "Understanding of common attacks (phishing, malware, brute force)"],
    roadmapTopics: ["CIA triad & threat basics", "network & system log analysis", "incident response flow", "hardening basics", "security tooling awareness"],
    projectIdeas: ["Home SOC: Wazuh/ELK lab detecting simulated attacks", "Write 3 incident reports from lab exercises"],
    prepWeeks: prep(14, "Assumes networking fundamentals first; security content layered on top."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "it-project-coordinator",
    title: "IT Project Coordinator",
    family: "operations",
    description: "Keeps IT projects organized: schedules, risks, status, and communication.",
    coreSkills: ["communication", "scheduling & tracking", "documentation", "risk tracking", "meeting facilitation", "basic technical literacy"],
    niceToHave: ["jira/ms project", "agile certifications", "budget basics"],
    entryRequirements: ["Evidence of coordination work (even academic/community)", "Clear status reporting samples"],
    roadmapTopics: ["project lifecycle basics", "WBS & estimation", "status reporting", "risk registers", "stakeholder communication"],
    projectIdeas: ["Plan a real small project end to end with artifacts", "Create a project status dashboard"],
    prepWeeks: prep(6, "Assumes existing organizational strengths; formal PM tools are quick to learn."),
    salaryNote: SALARY_NOTE,
  },
  {
    id: "technical-operations-associate",
    title: "Technical Operations Associate",
    family: "operations",
    description: "Keeps services running: monitoring, batch jobs, access requests, and process reliability.",
    coreSkills: ["monitoring basics", "process discipline", "ticketing", "scripting basics", "communication", "attention to detail"],
    niceToHave: ["cloud basics", "sql", "scheduling tools (cron)"],
    entryRequirements: ["Comfort with checklists and repetition without losing accuracy", "Basic scripting to reduce manual work"],
    roadmapTopics: ["monitoring & alerting concepts", "runbooks & change control", "job scheduling", "access management", "incident basics"],
    projectIdeas: ["Automate a daily checklist with a script + logging", "Build a monitoring dashboard from open tools"],
    prepWeeks: prep(6, "Assumes familiarity with IT basics; role-specific tools are taught on the job."),
    salaryNote: SALARY_NOTE,
  },
];

// ---------------------------------------------------------------------------
// Compatibility scoring (evidence-based)
// ---------------------------------------------------------------------------

export interface PathEvidence {
  /** Lowercased skill tokens from profile + resume. */
  skills: Set<string>;
  /** Assessment topic → score (0-100). */
  topicScores: Map<string, number>;
  /** Roles the user explicitly prefers (lowercased). */
  preferredRoles: string[];
  hasProjects: boolean;
  hasEducation: boolean;
}

export interface PathMatch {
  path: CareerPath;
  compatibility: number; // 0..100
  matchedSkills: string[];
  missingSkills: string[];
  evidenceNotes: string[];
  reasons: string[];
  disclaimer: string;
}

function skillMatched(skill: string, evidence: PathEvidence): boolean {
  const s = skill.toLowerCase();
  if (evidence.skills.has(s)) return true;
  // Token-level tolerance: "windows troubleshooting" vs "windows" + "troubleshooting".
  const tokens = s.split(/\s+/).filter((t) => t.length > 3);
  return tokens.length > 0 && tokens.every((t) => [...evidence.skills].some((have) => have.includes(t)));
}

function topicBonus(skill: string, evidence: PathEvidence): number {
  for (const [topic, score] of evidence.topicScores) {
    const t = topic.toLowerCase();
    const tokens = skill.toLowerCase().split(/\s+/).filter((x) => x.length > 3);
    if (tokens.some((tok) => t.includes(tok))) return score >= 70 ? 10 : score >= 40 ? 5 : 0;
  }
  return 0;
}

export function matchPath(path: CareerPath, evidence: PathEvidence): PathMatch {
  const matched: string[] = [];
  const missing: string[] = [];
  let raw = 0;
  const maxRaw = path.coreSkills.length * 10 + 25;

  for (const skill of path.coreSkills) {
    if (skillMatched(skill, evidence)) {
      matched.push(skill);
      raw += 10 + topicBonus(skill, evidence);
    } else {
      missing.push(skill);
    }
  }

  const reasons: string[] = [];
  const evidenceNotes: string[] = [];
  if (evidence.preferredRoles.some((r) => r.includes(path.title.toLowerCase()) || path.title.toLowerCase().includes(r))) {
    raw += 15;
    reasons.push("This is one of your stated target roles.");
  }
  if (evidence.hasProjects) {
    raw += 5;
    reasons.push("You have project evidence on file — this matters for every technical role.");
  }
  if (evidence.hasEducation) {
    raw += 5;
    evidenceNotes.push("Education recorded on your profile supports eligibility screening.");
  }
  if (matched.length > 0) evidenceNotes.push(`${matched.length} of ${path.coreSkills.length} core skills appear in your resume/profile (self-reported — verify in interviews).`);
  if (missing.length > 0) evidenceNotes.push(`Missing: ${missing.join(", ")}. These are learnable — see the roadmap topics.`);

  return {
    path,
    compatibility: clamp(Math.round((raw / maxRaw) * 100), 0, 100),
    matchedSkills: matched,
    missingSkills: missing,
    evidenceNotes,
    reasons,
    disclaimer:
      "Compatibility is a transparent estimate from your own recorded evidence, not a hiring prediction and not a limit on what you can pursue. Compare paths side by side and pick deliberately.",
  };
}

export function rankPaths(evidence: PathEvidence): PathMatch[] {
  return CAREER_PATHS.map((p) => matchPath(p, evidence)).sort((a, b) => b.compatibility - a.compatibility);
}
