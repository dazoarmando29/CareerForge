/**
 * Job posting safety checker (PROJECT_SPEC §21).
 * Deterministic red-flag detection from posting text + sender details.
 * IMPORTANT: it flags WARNING SIGNS with evidence — it never declares a
 * company fraudulent without adequate evidence (explicit spec rule).
 */

export interface SafetyFlag {
  id: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  evidence: string | null;
}

export interface SafetyReport {
  riskLevel: "clean" | "caution" | "warning" | "high-risk";
  flags: SafetyFlag[];
  positiveSignals: string[];
  disclaimer: string;
}

const FREE_EMAIL_DOMAINS = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "proton.me", "protonmail.com", "aol.com", "mail.com", "icloud.com"];

export function checkPostingSafety(input: {
  text: string;
  contactEmail?: string | null;
  companyName?: string | null;
  postingUrl?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
}): SafetyReport {
  const text = input.text ?? "";
  const lower = text.toLowerCase();
  const flags: SafetyFlag[] = [];
  const positiveSignals: string[] = [];

  // --- Money requests (the single biggest scam indicator) ---
  const moneyMatch =
    /(pay|payment|send|deposit|transfer|fee|charge|cash)\s*(a|an|the|your|our|is)?\s*(registration|processing|training|placement|application|uniform|equipment|materials?)?\s*fee/i.exec(text) ??
    /(registration|processing|training|placement|application)\s*fee/i.exec(text) ??
    /(pay|send|transfer)\s*(money|cash|php|pesos?|₱|\$)\s*(to|via|through)/i.exec(text);
  if (moneyMatch) {
    flags.push({
      id: "money-request",
      severity: "high",
      title: "Requests you to pay money",
      detail:
        "Legitimate employers do not charge application, registration, training, or placement fees. In the Philippines, DOLE-regulated agencies are prohibited from charging placement fees to workers for local employment.",
      evidence: moneyMatch[0].slice(0, 120),
    });
  }

  if (/\b(bank account|credit card|online banking|gcash|paymaya|paypal)\b[^.]{0,60}\b(password|pin|otp|one[- ]time)\b/i.test(text)) {
    flags.push({
      id: "credentials-request",
      severity: "high",
      title: "Requests banking credentials or OTPs",
      detail: "No employer ever needs your banking password, PIN, or one-time codes. This is a strong scam indicator.",
      evidence: "Mentions banking/e-wallet credentials in the posting.",
    });
  }

  // --- Sensitive personal data early in the process ---
  const sensitive =
    /(sss number|tin number|philhealth number|pag-?ibig number|passport number|mother'?s maiden name|birth certificate)\b/i.exec(text);
  if (sensitive && /(send|submit|provide|email)\s*(us\s*)?(your)?[^.]{0,40}(sss number|tin number|philhealth|pag-?ibig|passport|maiden name|birth certificate)/i.test(text)) {
    flags.push({
      id: "sensitive-data",
      severity: "medium",
      title: "Requests government ID numbers early",
      detail:
        "Government ID numbers are needed only after a job offer and during onboarding — never in the initial application. Share them only through verified, secure channels.",
      evidence: sensitive[0].slice(0, 80),
    });
  }

  // --- Unrealistic compensation ---
  if (input.salaryMin != null && input.salaryMin > 150_000) {
    flags.push({
      id: "unrealistic-pay",
      severity: "medium",
      title: "Unusually high salary for the described role",
      detail:
        `The posted minimum (₱${input.salaryMin.toLocaleString()}) is unusually high for entry-level work. Very high pay for simple tasks is a common lure — verify the company and role carefully.`,
      evidence: `Salary floor: ₱${input.salaryMin.toLocaleString()}`,
    });
  }
  if (/(earn|make|income)\s*(up to|as much as)?\s*(php|₱|pesos?)?\s*\d{4,7}\s*(per|a)?\s*(day|week)/i.test(text)) {
    const payClaim = /(earn|make|income)[^.]{0,50}(day|week)/i.exec(text);
    flags.push({
      id: "income-claim",
      severity: "medium",
      title: "Income claims framed per day/week",
      detail: "Quick, high per-day income claims are common in task scams and pyramiding schemes. Verify what the actual job duties are.",
      evidence: payClaim?.[0].slice(0, 100) ?? null,
    });
  }

  // --- Pressure and vague descriptions ---
  if (/(immediately|hurry|limited slots|first \d+ (applicants|people)|act now|no interview needed|guaranteed (income|hire))/i.test(text)) {
    const pressure = /(immediately|hurry|limited slots|first \d+ (applicants|people)|act now|no interview needed|guaranteed (income|hire))[^.]{0,40}/i.exec(text);
    flags.push({
      id: "pressure-tactics",
      severity: "medium",
      title: "High-pressure or 'guaranteed' language",
      detail: "Real hiring processes include screening and interviews. Urgency pressure and guarantees are manipulation tactics.",
      evidence: pressure?.[0].slice(0, 100) ?? null,
    });
  }

  const duties = /\b(duties|responsibilities|you will|the role|job description)\b/i.test(text);
  const hasRealWork =
    /\b(develop|support|test|analyze|manage|assist|maintain|design|handle|serve|write|coordinate|troubleshoot)\b/i.test(text);
  if (!duties && !hasRealWork && text.length > 200) {
    flags.push({
      id: "vague-duties",
      severity: "low",
      title: "Job duties are vague or missing",
      detail: "Scam postings often describe earnings instead of work. Ask the recruiter for a concrete job description.",
      evidence: null,
    });
  }

  if (/(pyramid|downline|recruit \d+ people|network marketing|matrix cycler)/i.test(text)) {
    flags.push({
      id: "pyramiding",
      severity: "high",
      title: "Recruitment-based compensation language",
      detail: "Earning by recruiting people rather than doing work is the definition of a pyramiding scheme, which is illegal in the Philippines.",
      evidence: "Posting mentions recruitment-based earnings.",
    });
  }

  // --- Contact/domain checks ---
  if (input.contactEmail) {
    const domain = input.contactEmail.split("@")[1]?.toLowerCase() ?? "";
    if (FREE_EMAIL_DOMAINS.includes(domain)) {
      flags.push({
        id: "free-email",
        severity: "low",
        title: "Free email domain for applications",
        detail:
          "Small businesses do use free email — this alone is NOT a red flag. But combined with other warnings it lowers trust; official company email domains are more verifiable.",
        evidence: `Contact: ${input.contactEmail.replace(/^(.).*(@.*)$/, "$1***$2")}`,
      });
    }
    if (domain && !FREE_EMAIL_DOMAINS.includes(domain)) {
      positiveSignals.push(`Applications go to a company-domain email (@${domain}).`);
    }
  }
  if (input.postingUrl && /^https:\/\//i.test(input.postingUrl)) {
    positiveSignals.push("The posting uses a secure (https) link.");
  }
  if (duties && hasRealWork) {
    positiveSignals.push("The posting describes concrete job duties.");
  }
  if (input.salaryMin != null && input.salaryMax != null && input.salaryMax >= input.salaryMin) {
    positiveSignals.push("A specific salary range is published (a transparency signal).");
  }
  if (input.companyName && input.companyName.trim().length > 1) {
    positiveSignals.push("A named company is listed — look it up independently (SEC/DTI registration, reviews, real website).");
  }

  // --- Aggregate risk level ---
  const high = flags.filter((f) => f.severity === "high").length;
  const medium = flags.filter((f) => f.severity === "medium").length;
  const riskLevel: SafetyReport["riskLevel"] =
    high > 0 ? "high-risk" : medium >= 2 ? "warning" : flags.length > 0 ? "caution" : "clean";

  return {
    riskLevel,
    flags,
    positiveSignals,
    disclaimer:
      "These are automated warning signs, not a verdict. No company is declared fraudulent without adequate evidence — verify independently through SEC/DTI registration, the company's official website, and reviews. If a posting asks you for money or banking credentials, do not proceed regardless of other signals.",
  };
}
