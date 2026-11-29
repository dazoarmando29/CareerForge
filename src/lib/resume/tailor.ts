/**
 * Tailored resume generation (PROJECT_SPEC §9).
 * Creates a TAILORED COPY of the master resume for a specific job — the master
 * is never modified. Adjustments are strictly truthful:
 * - matched skills are surfaced/reordered (they already exist in the user's data),
 * - keywords from the job description are added ONLY when they already appear in
 *   the user's own resume text (e.g. a tool mentioned in a bullet but missing
 *   from the skills list),
 * - everything the user genuinely lacks is reported as a note instead of being
 *   fabricated into the document.
 */
import type { ResumeDocument, SkillItem } from "@/types/resume";
import type { JobMatchReport } from "@/lib/jobs/jd-parse";
import { newId } from "@/types/resume";

export interface TailorOptions {
  jobTitle: string | null;
  companyName: string | null;
  match: JobMatchReport;
  /** Keywords detected in the job description (from the match's missing/matched lists). */
  jobKeywords: string[];
}

export interface TailoredResume {
  document: ResumeDocument;
  title: string;
  /** Honest log of what was changed and what could NOT be added. */
  notes: string[];
}

export function tailorResume(master: ResumeDocument, opts: TailorOptions): TailoredResume {
  // Deep clone — the master document object must never be mutated.
  const doc: ResumeDocument = JSON.parse(JSON.stringify(master)) as ResumeDocument;
  const notes: string[] = [];

  const target = opts.jobTitle ?? opts.companyName ?? "target role";
  const title = `Tailored — ${target}${opts.companyName ? ` (${opts.companyName})` : ""}`.slice(0, 120);

  // 1) Headline: state the applied-for role honestly.
  const previousHeadline = doc.contact.headline;
  doc.contact.headline = opts.jobTitle ? `Applying for: ${opts.jobTitle}` : doc.contact.headline;
  if (opts.jobTitle && previousHeadline !== doc.contact.headline) {
    notes.push(`Headline set to the target role: "${opts.jobTitle}".`);
  }

  // 2) Collect ALL user text to check what genuinely exists in their content.
  const userText = JSON.stringify(doc).toLowerCase();

  // 3) Surface real keywords: if a job keyword appears anywhere in the user's
  //    own content but is missing from the skills section, add it there.
  const skillsSection = doc.sections.find((s) => s.type === "skills");
  const existingSkillNames = new Set(
    skillsSection && skillsSection.type === "skills"
      ? skillsSection.items.map((i) => i.name.trim().toLowerCase())
      : []
  );

  const surfaced: string[] = [];
  if (skillsSection && skillsSection.type === "skills") {
    for (const keyword of opts.jobKeywords) {
      const k = keyword.trim();
      if (!k || k.length < 2 || k.length > 40) continue;
      const kl = k.toLowerCase();
      if (existingSkillNames.has(kl)) continue;
      // Only surface when the keyword demonstrably appears in the user's content
      // (e.g. "MySQL" mentioned in a bullet but not listed as a skill).
      const appearsInContent = new RegExp(`\\b${kl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
        // Search everything EXCEPT the skills list itself.
        JSON.stringify(doc.sections.filter((s) => s.type !== "skills")).toLowerCase() +
          " " +
          JSON.stringify(doc.contact).toLowerCase()
      );
      if (appearsInContent) {
        const item: SkillItem = { id: newId("skl"), name: k, level: "", category: "" };
        skillsSection.items.push(item);
        existingSkillNames.add(kl);
        surfaced.push(k);
      }
    }
  }
  if (surfaced.length > 0) {
    notes.push(
      `Surfaced ${surfaced.length} skill(s) that appear in your own content but were missing from the skills list: ${surfaced.join(", ")}.`
    );
  }

  // 4) Reorder skills: matched skills first (truthful reordering only).
  const matchedSet = new Set(
    [...opts.match.required, ...opts.match.preferred]
      .filter((r) => r.state === "self-reported" || r.state === "demonstrated")
      .map((r) => r.text.toLowerCase())
  );
  if (skillsSection && skillsSection.type === "skills" && matchedSet.size > 0) {
    const matchScore = (name: string): number => {
      const n = name.toLowerCase();
      for (const m of matchedSet) {
        if (m.includes(n) || n.includes(m)) return 1;
      }
      return 0;
    };
    const reordered = [...skillsSection.items].sort((a, b) => matchScore(b.name) - matchScore(a.name));
    const changed = reordered.some((item, i) => item.id !== skillsSection.items[i]?.id);
    skillsSection.items = reordered;
    if (changed) notes.push("Skills reordered so the ones matching this job appear first.");
  }

  // 5) Add the target role to a hidden "additional information" style note? NO —
  //    keep the document clean. Instead, report what could not be added:
  const notAddable = opts.match.missingKeywords.filter((k) => {
    const kl = k.toLowerCase();
    return !new RegExp(`\\b${kl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(userText);
  });
  if (notAddable.length > 0) {
    notes.push(
      `NOT added (they are not in your real experience — add them only after you genuinely gain them, or address them in your cover letter/interview): ${notAddable.slice(0, 8).join(", ")}.`
    );
  }
  if (opts.match.missingRequired.length > 0) {
    notes.push(
      `Reminder: ${opts.match.missingRequired.length} required qualification(s) are still unmatched — consider applying anyway only where you meet most requirements, and prepare honest answers for the gaps.`
    );
  }

  notes.push("Your master resume was not modified — this is a separate copy you can edit or delete.");

  return { document: doc, title, notes };
}
