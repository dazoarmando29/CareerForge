/**
 * Export helpers: plain-text serializer and pre-flight validation that warns
 * about layout/content problems BEFORE the user downloads a file (spec §8).
 */
import type { ResumeDocument, Section } from "@/types/resume";
import { countResumeContent } from "@/types/resume";
import { getTemplate } from "./templates";

export interface ExportWarning {
  level: "critical" | "warning" | "info";
  message: string;
}

export function resumeToPlainText(doc: ResumeDocument): string {
  const lines: string[] = [];
  const t = (s: string) => s.trim();

  lines.push(doc.contact.fullName || "Your Name");
  if (doc.contact.headline) lines.push(doc.contact.headline);
  const contactBits = [
    doc.contact.email,
    doc.contact.phone,
    doc.contact.location,
    ...doc.contact.links.map((l) => l.url),
  ].filter(Boolean);
  if (contactBits.length) lines.push(contactBits.join(" | "));
  lines.push("");

  const pushSection = (s: Section) => {
    if (!s.visible) return;
    lines.push(s.title.toUpperCase());
    lines.push("-".repeat(Math.min(s.title.length + 2, 40)));
    if (s.type === "summary") {
      if (t(s.text)) lines.push(t(s.text));
    } else if (s.type === "skills") {
      for (const item of s.items.filter((i) => i.name.trim())) {
        lines.push(t(`${item.name}${item.level ? ` (${item.level})` : ""}`));
      }
    } else {
      for (const item of s.items) {
        const anyItem = item as unknown as Record<string, string | string[] | boolean>;
        const header = [
          typeof anyItem.role === "string" ? anyItem.role : typeof anyItem.title === "string" ? anyItem.title : typeof anyItem.degree === "string" ? anyItem.degree : typeof anyItem.name === "string" ? anyItem.name : "",
          typeof anyItem.company === "string" && anyItem.company ? anyItem.company : typeof anyItem.school === "string" && anyItem.school ? anyItem.school : typeof anyItem.issuer === "string" && anyItem.issuer ? anyItem.issuer : typeof anyItem.subtitle === "string" ? anyItem.subtitle : "",
          typeof anyItem.startDate === "string" && anyItem.startDate
            ? `${anyItem.startDate} – ${anyItem.current ? "Present" : (anyItem.endDate as string) || ""}`
            : typeof anyItem.date === "string" && anyItem.date
              ? anyItem.date
              : "",
        ]
          .map((v) => (typeof v === "string" ? v.trim() : ""))
          .filter(Boolean)
          .join(" — ");
        if (header) lines.push(header);
        const tech = typeof anyItem.tech === "string" && anyItem.tech ? anyItem.tech : "";
        if (tech) lines.push(tech);
        const description = typeof anyItem.description === "string" && anyItem.description ? anyItem.description : "";
        if (description) lines.push(description);
        const details = Array.isArray(anyItem.details) ? (anyItem.details as string[]) : [];
        const bullets = Array.isArray(anyItem.bullets) ? (anyItem.bullets as string[]) : [];
        for (const b of [...details, ...bullets]) {
          if (b.trim()) lines.push(`- ${t(b)}`);
        }
      }
    }
    lines.push("");
  };

  for (const s of doc.sections) pushSection(s);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

/**
 * Pre-flight checks. Estimates page overflow from content volume (the PDF
 * renderer paginates automatically, but this warns when the resume is likely
 * longer than the intended 1–2 pages).
 */
export function validateExport(doc: ResumeDocument): ExportWarning[] {
  const warnings: ExportWarning[] = [];
  const { words, bullets, items } = countResumeContent(doc);
  const template = getTemplate(doc.meta.templateId);

  if (!doc.contact.fullName.trim()) {
    warnings.push({ level: "critical", message: "Your name is missing — add it before exporting." });
  }
  if (!doc.contact.email.trim() && !doc.contact.phone.trim()) {
    warnings.push({ level: "critical", message: "No contact email or phone number — recruiters cannot reach you." });
  }
  if (items === 0) {
    warnings.push({ level: "critical", message: "The resume has no content items yet." });
  }

  // Page estimate: roughly 480–550 words per A4 page at default settings.
  const wordsPerPage = doc.meta.page.size === "A4" ? 500 : 480;
  const estimatedPages = Math.max(1, Math.ceil(words / wordsPerPage));
  if (estimatedPages > 2) {
    warnings.push({
      level: "warning",
      message: `Content is approximately ${estimatedPages} pages (~${words} words). Entry-level resumes should stay within 1–2 pages.`,
    });
  }
  if (words < 150) {
    warnings.push({
      level: "warning",
      message: "Resume content is very short — it may look incomplete to recruiters.",
    });
  }
  if (doc.meta.showPhoto && template.photoPosition === "none") {
    warnings.push({
      level: "info",
      message: `Photos are not part of the "${template.name}" layout. The photo will be hidden in this export (recommended for ATS and international applications).`,
    });
  }
  const invisible = doc.sections.filter((s) => !s.visible).length;
  if (invisible > 0) {
    warnings.push({
      level: "info",
      message: `${invisible} hidden section(s) will NOT appear in the export.`,
    });
  }
  if (bullets > 0 && bullets < 4) {
    warnings.push({
      level: "info",
      message: "Only a few achievement bullets found — measurable evidence strengthens every application.",
    });
  }
  return warnings;
}
