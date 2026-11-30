/**
 * Client-safe resume structuring: text sanitizing, RTF conversion, format
 * detection, and heuristic extraction into a draft ResumeDocument.
 * NO server-only imports here (no pdf-parse/mammoth/child_process) — this module
 * is used both by the server import route and by in-browser OCR.
 *
 * The structuring pipeline is designed for real-world resumes:
 * 1. "Logical lines": wrapped lines are merged back into the sentence/bullet
 *    they belong to (PDF extraction breaks mid-sentence).
 * 2. Contact block: name / location / contact line / headline detected by shape.
 * 3. Sections by keyword headings in short lines ("XENTRA PROJECTS" counts).
 * 4. Entries parsed with glue-aware date separation ("TechnologyAug 2019 - Aug
 *    2023" → degree + dates) and company|role splitting.
 * 5. Skills keep their categories ("Languages & Frameworks: C#, ...").
 * 6. Certifications extract issuer, date, and Badge/credential IDs.
 */
import {
  emptySection,
  experienceItemSchema,
  educationItemSchema,
  skillItemSchema,
  projectItemSchema,
  certificationItemSchema,
  customItemSchema,
  newId,
  parseResumeDocument,
  resumeDocumentSchema,
  type CertificationItem,
  type ProjectItem,
  type ResumeDocument,
  type Section,
  type SectionType,
} from "@/types/resume";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export type ImportFormat = "pdf" | "docx" | "doc" | "txt" | "rtf" | "image";

export class ResumeImportError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "unsupported-type"
      | "too-large"
      | "bad-magic"
      | "parse-failed"
      | "empty"
  ) {
    super(message);
    this.name = "ResumeImportError";
  }
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

const EXTENSION_FORMATS: Record<string, ImportFormat> = {
  pdf: "pdf",
  docx: "docx",
  doc: "doc",
  txt: "txt",
  text: "txt",
  rtf: "rtf",
  png: "image",
  jpg: "image",
  jpeg: "image",
};

export function detectFormat(filename: string, mimeType?: string): ImportFormat | null {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const byExt = EXTENSION_FORMATS[ext];
  if (byExt) return byExt;
  if (mimeType?.includes("pdf")) return "pdf";
  if (mimeType?.includes("wordprocessingml")) return "docx";
  if (mimeType?.startsWith("text/")) return "txt";
  return null;
}

export function validateUpload(filename: string, size: number, mimeType?: string): ImportFormat {
  if (size > MAX_UPLOAD_BYTES) {
    throw new ResumeImportError(
      `File is ${(size / 1024 / 1024).toFixed(1)} MB — the limit is ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`,
      "too-large"
    );
  }
  if (size === 0) throw new ResumeImportError("File is empty.", "empty");
  const format = detectFormat(filename, mimeType);
  if (!format) {
    throw new ResumeImportError(
      "Unsupported file type. Supported: PDF, DOCX, TXT, RTF (plus pasted text).",
      "unsupported-type"
    );
  }
  return format;
}

/** Magic-byte verification to reject mislabeled/malicious uploads. */
export function verifyMagicBytes(buffer: Uint8Array, format: ImportFormat): void {
  const head = buffer.slice(0, 8);
  const ascii = String.fromCharCode(...head);
  const ok = (() => {
    switch (format) {
      case "pdf":
        return ascii.startsWith("%PDF");
      case "docx":
        return ascii.startsWith("PK"); // OOXML zip container
      case "rtf":
        return ascii.startsWith("{\\rtf");
      case "txt":
        return true; // text has no reliable magic; content is sanitized instead
      case "doc":
      case "image":
        return false; // images go through client-side OCR; .doc unsupported
      default:
        return false;
    }
  })();
  if (!ok) {
    throw new ResumeImportError(
      "File content does not match its extension (possible invalid or malicious file). Upload rejected.",
      "bad-magic"
    );
  }
}

// ---------------------------------------------------------------------------
// Text extraction
// ---------------------------------------------------------------------------

/** Strip control characters and normalize whitespace defensively. */
export function sanitizeExtractedText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
}

/**
 * Removes non-text RTF groups ({\fonttbl...}, {\colortbl...}, {\*\pict...}, etc.)
 * using brace matching so nested groups (e.g. {\*\shppict{\*\pict ...}}) are
 * dropped whole — font names and binary data must never leak into the resume.
 */
export function stripRtfGroups(rtf: string): string {
  const DROP = /^(?:\\(?:fonttbl|colortbl|stylesheet|info|pict|header|footer|themedata|colorschememapping|generator|listtable|listoverridetable|object|fldinst|nonshppict)\b|\\\*)/;
  let out = "";
  let i = 0;
  while (i < rtf.length) {
    const ch = rtf[i];
    if (ch === "{") {
      // Find the matching closing brace, skipping escaped characters.
      let depth = 0;
      let j = i;
      for (; j < rtf.length; j++) {
        if (rtf[j] === "\\") {
          j++; // skip the escaped character
          continue;
        }
        if (rtf[j] === "{") depth++;
        else if (rtf[j] === "}") {
          depth--;
          if (depth === 0) break;
        }
      }
      const inner = rtf.slice(i + 1, j > i ? j : rtf.length);
      if (DROP.test(inner)) {
        i = j + 1; // drop the entire group
        continue;
      }
      out += stripRtfGroups(inner); // recurse to drop nested non-text groups
      i = j + 1;
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

/** Minimal RTF → plain text converter (handles common Word RTF output). */
export function rtfToText(rtf: string): string {
  let text = stripRtfGroups(rtf);
  // Control words: \'hh hex escapes (ANSI), \uN unicode, \line/\tab/\par.
  text = text.replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  text = text.replace(/\\u(-?\d+)\??/g, (_, code: string) => {
    const n = Number(code);
    return String.fromCharCode(n < 0 ? n + 65536 : n);
  });
  text = text.replace(/\\(line|par|sect|page)\b/g, "\n");
  text = text.replace(/\\tab\b/g, "\t");
  text = text.replace(/\\[a-z]+-?\d* ?/gi, ""); // remaining control words
  text = text.replace(/[{}]/g, "");
  return sanitizeExtractedText(text);
}

// ---------------------------------------------------------------------------
// Heuristic structuring — logical lines
// ---------------------------------------------------------------------------

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE_RE = /(?:\+\d{1,3}[\s-]?)?(?:\(\d{2,4}\)[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3,4}/;
const BULLET_RE = /^(?:[•\-*▪●·]|\d+[.)])\s+/;
const MONTHS = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec";
const MONTH_RE = `(?:${MONTHS})[a-z]*\\.?`;
const DATE_RANGE_RE = new RegExp(
  `(${MONTH_RE}\\s*)?((?:19|20)\\d{2})\\s*(?:-|–|—|to)\\s*(${MONTH_RE}\\s*)?((?:19|20)\\d{2}|present|current|now)`,
  "i"
);
const SINGLE_DATE_RE = new RegExp(`(${MONTH_RE}\\s*)?((?:19|20)\\d{2})`, "i");

/**
 * Splits text where a month name is glued to the previous word and starts a
 * date, e.g. "Information TechnologyAug 2019" → "Information Technology" +
 * "Aug 2019", and "Backend DeveloperSep 2022" → "Backend Developer" | "Sep 2022".
 */
export function splitGluedDates(text: string): string[] {
  const boundary = new RegExp(`(?=(?:${MONTH_RE})\\s*(?:19|20)\\d{2}\\b)`, "i");
  return text
    .split(boundary)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isLikelyHeading(line: string): SectionType | null {
  const t = line.trim().replace(/[:•]+$/, "").trim();
  if (!t || t.length > 55 || t.length < 3) return null;
  // Headings are short lines; entries (with | or dates) are not headings.
  if (t.includes("|") || DATE_RANGE_RE.test(t)) return null;
  const lower = t.toLowerCase();
  const table: Array<[SectionType, RegExp]> = [
    ["summary", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:professional\s+summary|summary|career\s+objective|objective|profile|about(?:\s+me)?)$/i],
    ["experience", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:work\s+experience|professional\s+experience|employment\s+history|work\s+history|experience)$/i],
    ["education", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:education|educational\s+background|academic\s+background)$/i],
    ["skills", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:technical\s+skills|skills|core\s+competencies|technologies|key\s+skills)$/i],
    ["projects", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:projects?|personal\s+projects|academic\s+projects|portfolio|capstone)$/i],
    ["certifications", /^(?:[a-z0-9&\-\s']{0,30}\b)?(?:certifications?|certificates?|licenses?|trainings?|seminars?)$/i],
  ];
  for (const [type, re] of table) {
    if (re.test(lower)) return type;
  }
  return null;
}

/**
 * Merges wrapped lines back into their sentence/bullet. PDF extraction breaks
 * lines mid-sentence; a line that is not a bullet, heading, or entry START is a
 * continuation of the previous line.
 */
export function assembleLogicalLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) continue;
    const prevIdx = out.length - 1;
    const prev = prevIdx >= 0 ? out[prevIdx] : "";
    const isBullet = BULLET_RE.test(t);
    const heading = isLikelyHeading(t);
    const isEntryLike = t.includes("|") || DATE_RANGE_RE.test(t);
    // Contact-field lines (emails, URLs, phones) always stand alone — they
    // often start lowercase and must never be glued onto a previous line.
    const isFieldLike =
      EMAIL_RE.test(t) ||
      /^(?:https?:\/\/|www\.)|\b[\w-]+\.(?:com|ph|io|dev|net|org)\//i.test(t) ||
      /^\+?[\d\s()\-]{8,}$/.test(t);
    const prevIsEntryLike = prev.includes("|") || DATE_RANGE_RE.test(prev);
    const prevIsBullet = BULLET_RE.test(prev);
    const prevLooksHeading = Boolean(isLikelyHeading(prev));
    const startsNewSentence =
      isBullet || Boolean(heading) || isEntryLike || isFieldLike || prevIsEntryLike || prevLooksHeading;

    // Continuation signals: a lowercase/digit fragment clearly continues the
    // previous line. A SHORT tail (≤4 words, e.g. "Studio Code") may continue a
    // bullet whose sentence was cut mid-item. Comma lists ("Python, SQL") and
    // title-cased standalone lines are their own lines, never continuations.
    const startsLowerOrNumber = /^[a-z\d]/.test(t);
    const listLike = t.includes(",") && t.split(",").length >= 2 && t.length < 60;
    const shortTail = t.split(/\s+/).length <= 4 && !listLike;

    const isContinuation =
      prev.length > 0 &&
      !startsNewSentence &&
      (startsLowerOrNumber || (prevIsBullet && shortTail));

    if (isContinuation) {
      out[prevIdx] = `${prev} ${t}`;
    } else {
      out.push(t);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Contact block detection
// ---------------------------------------------------------------------------

interface ContactInfo {
  fullName: string;
  headline: string;
  location: string;
  email: string;
  phone: string;
  links: Array<{ id: string; label: string; url: string }>;
}

function extractContact(headerLines: string[]): ContactInfo {
  const info: ContactInfo = { fullName: "", headline: "", location: "", email: "", phone: "", links: [] };

  const body = headerLines.join("\n");
  info.email = body.match(EMAIL_RE)?.[0] ?? "";

  // Phone: prefer an explicit +63/09xx pattern, fall back to generic.
  const ph =
    body.match(/\+\d{10,13}/) ??
    body.match(/\b09\d{9}\b/) ??
    body.match(PHONE_RE);
  info.phone = ph?.[0]?.trim() ?? "";

  // Links: bare linkedin/github/portfolio paths count too.
  const urlMatches = body.match(/(?:https?:\/\/|www\.)[^\s,;)]+/gi) ?? [];
  const bareMatches = body.match(/\b(?:linkedin\.com\/in\/[\w-]+|github\.com\/[\w-]+|[\w-]+\.(?:com|ph|io|dev)\/[\w/-]+)/gi) ?? [];
  const seen = new Set<string>();
  for (const raw of [...urlMatches, ...bareMatches]) {
    const url = raw.replace(/[.,;|]+$/, "");
    const normalized = /^https?:\/\//.test(url) ? url : `https://${url}`;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    info.links.push({
      id: newId("lnk"),
      label: /linkedin/i.test(url) ? "LinkedIn" : /github/i.test(url) ? "GitHub" : "Portfolio",
      url: normalized,
    });
    if (info.links.length >= 4) break;
  }

  const remaining = headerLines.filter((l) => {
    const t = l.trim();
    return t && !EMAIL_RE.test(t) && !(info.phone && t.includes(info.phone));
  });

  // Name: first short, non-numeric line.
  info.fullName = remaining.find(
    (l) => l.trim().length >= 3 && l.trim().length <= 60 && !/\d/.test(l) && l.trim().split(/\s+/).length <= 5
  )?.trim() ?? "";

  // Location: "City, Province, Philippines"-shaped lines.
  info.location =
    remaining.find(
      (l) =>
        l.trim() !== info.fullName &&
        !/\d/.test(l) &&
        /^[A-Z][\w\s.,'-]+,\s*[\w\s.,'-]+$/.test(l.trim()) &&
        (l.includes(",") || /philippines/i.test(l)) &&
        l.trim().length <= 70
    )?.trim() ?? "";

  // Headline: first remaining line that reads like a role/profile line.
  info.headline =
    remaining.find(
      (l) =>
        l.trim() !== info.fullName &&
        l.trim() !== info.location &&
        l.trim().length > 8 &&
        l.trim().length <= 140 &&
        !isLikelyHeading(l)
    )?.trim() ?? "";

  return info;
}

// ---------------------------------------------------------------------------
// Entry parsing (experience / education / projects / certifications)
// ---------------------------------------------------------------------------

export interface ParsedEntry {
  primary: string;
  secondary: string;
  startDate: string;
  endDate: string;
  extra: string;
}

/** Parse a jammed entry line like "Company|RoleSep 2022 - Jan 2026". */
export function parseEntryLine(line: string): ParsedEntry {
  let work = line.trim();

  // 1) Pull credential ids out ("Badge ID: xxx", "ID: xxx").
  const badge = /(?:badge\s*id|credential\s*id|certificate\s*id)\s*:\s*([\w-]{6,})/i.exec(work);
  const extra = badge ? badge[1] : "";
  if (badge) work = work.replace(badge[0], " ").trim();

  // 2) Extract the date range (or single date) — glue-aware.
  let startDate = "";
  let endDate = "";
  const range = DATE_RANGE_RE.exec(work);
  if (range) {
    startDate = `${range[1] ?? ""}${range[2]}`.trim();
    endDate = `${range[3] ?? ""}${range[4]}`.trim();
    work = work.replace(range[0], " ").trim();
  } else {
    const single = SINGLE_DATE_RE.exec(work);
    if (single) {
      startDate = `${single[1] ?? ""}${single[2]}`.trim();
      work = work.replace(single[0], " ").trim();
    }
  }

  // 3) Split remaining glued segments at date boundaries (already removed) and
  //    field separators.
  const parts = work
    .split(/\s*[|•]\s*|\s+[-–—]\s+(?=[A-Z])/)
    .flatMap((p) => splitGluedDates(p))
    .map((p) => p.replace(/\s{2,}/g, " ").trim())
    .filter(Boolean);

  // 4) Primary/secondary assignment: company-ish first part → company|role.
  const companyish =
    /\b(inc|corp|llc|ltd|company|solutions|technologies|technologies|systems|group|partners|university|institute|college|agency|bank|services|society|corporation)\b/i;
  if (parts.length >= 2 && companyish.test(parts[0])) {
    return { primary: parts[0], secondary: parts.slice(1).join(" - "), startDate, endDate, extra };
  }
  return { primary: parts[0] ?? "", secondary: parts.slice(1).join(" - "), startDate, endDate, extra };
}

function isEntryLine(line: string): boolean {
  const t = line.trim();
  if (!t || BULLET_RE.test(t)) return false;
  return t.includes("|") || DATE_RANGE_RE.test(t);
}

// ---------------------------------------------------------------------------
// Full structuring
// ---------------------------------------------------------------------------

interface SectionDraft {
  type: SectionType;
  title: string;
  lines: string[];
}

function splitSections(logical: string[]): { header: string[]; sections: SectionDraft[] } {
  const sections: SectionDraft[] = [];
  const header: string[] = [];
  let current: SectionDraft | null = null;
  for (const line of logical) {
    const heading = isLikelyHeading(line);
    if (heading) {
      if (current) sections.push(current);
      current = { type: heading, title: line.trim().replace(/[:•]+$/, "").trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      header.push(line);
    }
  }
  if (current) sections.push(current);
  return { header, sections };
}

function bulletsOf(lines: string[]): string[] {
  return lines
    .filter((l) => BULLET_RE.test(l))
    .map((l) => l.replace(BULLET_RE, "").trim())
    .filter(Boolean);
}

/**
 * Convert unstructured resume text into a draft ResumeDocument.
 * Extracted data is a best-effort draft — the UI presents the raw text beside
 * the structured fields so the user can correct parsing mistakes.
 */
export function structureResumeText(rawText: string, templateId = "classic-ats"): {
  document: ResumeDocument;
  unassignedLines: string[];
} {
  const text = sanitizeExtractedText(rawText);
  const logical = assembleLogicalLines(text.split("\n"));
  const { header, sections } = splitSections(logical);
  const doc = parseResumeDocument({ meta: { templateId }, sections: [] });
  const unassignedLines: string[] = [];

  // ----- contact block -----
  doc.contact = extractContact(header);

  for (const draft of sections) {
    switch (draft.type) {
      case "summary": {
        const section = emptySection("summary", draft.title) as Extract<Section, { type: "summary" }>;
        section.text = draft.lines.join(" ").replace(/\s+/g, " ").trim();
        doc.sections.push(section);
        break;
      }

      case "skills": {
        const section = emptySection("skills", draft.title) as Extract<Section, { type: "skills" }>;
        const items: ReturnType<typeof skillItemSchema.parse>[] = [];
        for (const line of draft.lines) {
          const content = line.replace(BULLET_RE, "").trim();
          if (!content) continue;
          const catMatch = /^([^:]{2,40}):\s*(.+)$/.exec(content);
          const category = catMatch ? catMatch[1].trim() : "";
          const values = (catMatch ? catMatch[2] : content)
            .split(/\s*[,;•|]\s*|\s+and\s+/i)
            .map((s) => s.trim())
            .filter((s) => s.length > 1 && s.length < 48);
          for (const name of values) {
            items.push(skillItemSchema.parse({ id: newId("skl"), name, category }));
          }
        }
        section.items = items.slice(0, 60);
        doc.sections.push(section);
        break;
      }

      case "experience": {
        const section = emptySection("experience", draft.title) as Extract<Section, { type: "experience" }>;
        const items: ReturnType<typeof experienceItemSchema.parse>[] = [];
        let currentBullets: string[] = [];
        let entryLines: string[] = [];
        const companyish =
          /\b(inc|corp|llc|ltd|company|solutions|technologies|systems|group|partners|university|institute|college|agency|bank|services|corporation)\b/i;
        const flush = () => {
          if (entryLines.length === 0) return;
          const parsed = parseEntryLine(entryLines.join(" | "));
          const parts = [parsed.primary, parsed.secondary].filter((p): p is string => Boolean(p));
          // Company may come first ("Xentra Inc. | Backend Developer") or last
          // ("IT Support Intern - Acme Corp") — pick the company-ish part.
          const companyIdx = parts.findIndex((p) => companyish.test(p));
          const company =
            companyIdx >= 0 ? parts[companyIdx] : parts.length > 1 ? parts[parts.length - 1] : "";
          const role =
            companyIdx >= 0
              ? parts.filter((_, i) => i !== companyIdx).join(" - ")
              : parts.length > 1
                ? parts.slice(0, -1).join(" - ")
                : parts[0] ?? "";
          items.push(
            experienceItemSchema.parse({
              id: newId("exp"),
              role,
              company,
              location: "",
              startDate: parsed.startDate,
              endDate: parsed.endDate,
              current: /present|current|now/i.test(parsed.endDate),
              bullets: currentBullets,
            })
          );
          entryLines = [];
          currentBullets = [];
        };
        for (const line of draft.lines) {
          if (BULLET_RE.test(line)) {
            currentBullets.push(line.replace(BULLET_RE, "").trim());
          } else if (isEntryLine(line)) {
            flush();
            entryLines.push(line.trim());
          } else if (entryLines.length > 0 && line.trim().split(/\s+/).length <= 6) {
            // A short line right under an entry with no bullets yet is a location/team.
            entryLines.push(line.trim());
          } else if (line.trim()) {
            unassignedLines.push(line.trim());
          }
        }
        flush();
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }

      case "education": {
        const section = emptySection("education", draft.title) as Extract<Section, { type: "education" }>;
        const items: ReturnType<typeof educationItemSchema.parse>[] = [];
        for (const line of draft.lines) {
          const content = line.replace(BULLET_RE, "").trim();
          if (!content || (!isEntryLine(content) && !splitGluedDates(content).length)) continue;
          const parsed = parseEntryLine(content);
          const degreeish =
            /\b(bachelor|master|bs|ba|bsc|msc|mba|ab|diploma|degree|science|arts|technology|engineering|computer|information)\b/i;
          const [a, b] = [parsed.primary, parsed.secondary];
          items.push(
            educationItemSchema.parse({
              id: newId("edu"),
              degree: degreeish.test(a) ? a : b || a,
              school: degreeish.test(a) ? b || "" : a,
              location: "",
              startDate: parsed.startDate,
              endDate: parsed.endDate,
              details: [],
            })
          );
        }
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }

      case "projects": {
        const section = emptySection("projects", draft.title) as Extract<Section, { type: "projects" }>;
        const items: ProjectItem[] = [];
        let current: ProjectItem | null = null;
        let currentBullets: string[] = [];
        const flush = () => {
          if (!current) return;
          items.push({ ...current, bullets: currentBullets });
          current = null;
          currentBullets = [];
        };
        for (const line of draft.lines) {
          if (BULLET_RE.test(line)) {
            currentBullets.push(line.replace(BULLET_RE, "").trim());
          } else if (isEntryLine(line)) {
            flush();
            const parsed = parseEntryLine(line.trim());
            current = projectItemSchema.parse({
              id: newId("prj"),
              title: parsed.primary,
              tech: [parsed.secondary, parsed.startDate && `${parsed.startDate} – ${parsed.endDate || ""}`.trim()]
                .filter(Boolean)
                .join(" · "),
              description: "",
              link: "",
              bullets: [],
            });
          } else if (current && line.trim().split(/\s+/).length <= 6) {
            // Team / subtitle line under the project title.
            const existing: ProjectItem = current;
            current = {
              ...existing,
              tech: [existing.tech, line.trim()].filter(Boolean).join(" · "),
            };
          } else if (line.trim()) {
            unassignedLines.push(line.trim());
          }
        }
        flush();
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }

      case "certifications": {
        const section = emptySection("certifications", draft.title) as Extract<Section, { type: "certifications" }>;
        const items: CertificationItem[] = [];
        for (const line of draft.lines) {
          const content = line.replace(BULLET_RE, "").trim();
          if (!content) continue;
          const parsed = parseEntryLine(content);
          // "Name - Issuer" or "Name: Issuer" split.
          const split = /^(.{3,60}?)\s+[-–—:]\s+(.{2,60})$/.exec(
            parsed.secondary ? `${parsed.primary} - ${parsed.secondary}` : parsed.primary
          );
          items.push(
            certificationItemSchema.parse({
              id: newId("crt"),
              name: split ? split[1].trim().replace(/[:.,;]+$/, "") : parsed.primary,
              issuer: split ? split[2].trim().replace(/[:.,;]+$/, "") : "",
              date: parsed.startDate || parsed.endDate,
              credentialId: parsed.extra,
            })
          );
        }
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }

      case "custom": {
        const section = emptySection("custom", draft.title) as Extract<Section, { type: "custom" }>;
        const parsedLines = draft.lines.filter((l) => l.trim());
        section.items = [
          customItemSchema.parse({
            id: newId("cus"),
            title: draft.title,
            bullets: parsedLines.slice(0, 12).map((l) => l.replace(BULLET_RE, "").trim()),
          }),
        ];
        doc.sections.push(section);
        break;
      }
    }
  }

  // Unrecognized content with no sections at all → keep it visible as custom.
  if (doc.sections.length === 0 && text.trim()) {
    const section = emptySection("custom", "Additional Information") as Extract<Section, { type: "custom" }>;
    const lines = logical.filter((l) => l.trim()).slice(0, 12).map((l) => l.replace(BULLET_RE, "").trim());
    section.items = [customItemSchema.parse({ id: newId("cus"), title: "Imported content", bullets: lines })];
    doc.sections.push(section);
    unassignedLines.push(...logical.filter((l) => l.trim()).slice(0, 40));
  }

  return {
    document: resumeDocumentSchema.parse(doc),
    unassignedLines: unassignedLines.slice(0, 40),
  };
}
