/**
 * Client-safe resume structuring: text sanitizing, RTF conversion, format
 * detection, and heuristic extraction into a draft ResumeDocument.
 * NO server-only imports here (no pdf-parse/mammoth/child_process) — this module
 * is used both by the server import route and by in-browser OCR.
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
  type ResumeDocument,
  type Section,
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
// Heuristic structuring
// ---------------------------------------------------------------------------

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/;
const PHONE_RE = /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{2,4}\)?[\s-]?)?\d{3}[\s-]?\d{4}/;
const URL_RE = /(?:https?:\/\/|www\.)[^\s,;)]+/gi;

const SECTION_PATTERNS: { type: Section["type"]; re: RegExp }[] = [
  { type: "summary", re: /^(professional\s+summary|summary|career\s+objective|objective|profile|about\s+me)\b/i },
  { type: "experience", re: /^(work\s+experience|professional\s+experience|experience|employment\s+history|work\s+history)\b/i },
  { type: "education", re: /^(education|educational\s+background|academic\s+background|academic\s+training)\b/i },
  { type: "skills", re: /^(technical\s+skills|skills|core\s+competencies|technical\s+competencies|technologies|key\s+skills)\b/i },
  { type: "projects", re: /^(projects|personal\s+projects|academic\s+projects|portfolio|capstone)\b/i },
  { type: "certifications", re: /^(certifications?|certificates?|licenses?|trainings?|seminars?|courses)\b/i },
];

interface RawSection {
  type: Section["type"];
  title: string;
  lines: string[];
}

function splitSections(lines: string[]): RawSection[] {
  const sections: RawSection[] = [];
  let current: RawSection | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    const isHeadingLine =
      trimmed.length > 0 &&
      trimmed.length < 60 &&
      !/^\s*[-•*•]/.test(trimmed) &&
      SECTION_PATTERNS.some((p) => p.re.test(trimmed));
    if (isHeadingLine) {
      if (current) sections.push(current);
      const match = SECTION_PATTERNS.find((p) => p.re.test(trimmed))!;
      current = { type: match.type, title: trimmed.replace(/[:•]/g, "").trim(), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);
  return sections;
}

function splitBullets(lines: string[]): { bullets: string[]; other: string[] } {
  const bullets: string[] = [];
  const other: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (/^([-•*▪●·]|\d+[.)])\s+/.test(t)) {
      bullets.push(t.replace(/^([-•*▪●·]|\d+[.)])\s+/, "").trim());
    } else {
      other.push(t);
    }
  }
  return { bullets, other };
}

/** Guess the person's name: first non-empty line before any section, title-cased. */
function guessName(lines: string[]): string {
  for (const line of lines.slice(0, 8)) {
    const t = line.trim();
    if (
      t &&
      t.length >= 3 &&
      t.length <= 60 &&
      !EMAIL_RE.test(t) &&
      !/\d/.test(t) &&
      !/https?:/i.test(t) &&
      t.split(/\s+/).length <= 5
    ) {
      return t;
    }
  }
  return "";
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
  const lines = text.split("\n");
  const doc = parseResumeDocument({ meta: { templateId }, sections: [] });

  doc.contact.fullName = guessName(lines);
  doc.contact.email = text.match(EMAIL_RE)?.[0] ?? "";
  const phoneMatch = text.match(PHONE_RE);
  doc.contact.phone = phoneMatch?.[0]?.trim() ?? "";
  const urls = text.match(URL_RE) ?? [];
  doc.contact.links = urls.slice(0, 4).map((url) => ({
    id: newId("lnk"),
    label: /github/i.test(url) ? "GitHub" : /linkedin/i.test(url) ? "LinkedIn" : "Portfolio",
    url: url.replace(/[.,;]+$/, ""),
  }));

  const rawSections = splitSections(lines);
  const beforeFirstSection = rawSections.length > 0
    ? lines.slice(0, lines.indexOf(rawSections[0].lines[0] ?? "")).join("\n")
    : text;

  // Headline: second short line in the header block, if present.
  const headerLines = beforeFirstSection.split("\n").map((l) => l.trim()).filter(Boolean);
  const headlineCandidate = headerLines.find(
    (l) => l !== doc.contact.fullName && l.length > 5 && l.length < 80 && !EMAIL_RE.test(l) && !/\d{4}/.test(l)
  );
  doc.contact.headline = headlineCandidate ?? "";

  const unassignedLines: string[] = [];

  for (const raw of rawSections) {
    switch (raw.type) {
      case "summary": {
        const section = emptySection("summary", raw.title) as Extract<Section, { type: "summary" }>;
        section.text = raw.lines.join(" ").replace(/\s+/g, " ").trim();
        doc.sections.push(section);
        break;
      }
      case "skills": {
        const section = emptySection("skills", raw.title) as Extract<Section, { type: "skills" }>;
        const { bullets, other } = splitBullets(raw.lines);
        const names = [...bullets, ...other.join(" ").split(/[,;•|]/)]
          .map((s) => s.trim())
          .filter((s) => s.length > 1 && s.length < 40);
        section.items = names.slice(0, 30).map((name) => skillItemSchema.parse({ id: newId("skl"), name }));
        doc.sections.push(section);
        break;
      }
      case "education": {
        const section = emptySection("education", raw.title) as Extract<Section, { type: "education" }>;
        const { other } = splitBullets(raw.lines);
        const entries = other.filter(Boolean);
        const items = entries.slice(0, 6).map((entry) => {
          const dates = entry.match(/(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|present|current)/i)?.[0] ?? "";
          return educationItemSchema.parse({
            id: newId("edu"),
            degree: entry.replace(dates, "").trim().slice(0, 160),
            endDate: dates.split(/[-–—]/)[1]?.trim() ?? "",
            startDate: dates.split(/[-–—]/)[0]?.trim() ?? "",
          });
        });
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }
      case "experience": {
        const section = emptySection("experience", raw.title) as Extract<Section, { type: "experience" }>;
        const { bullets, other } = splitBullets(raw.lines);
        const entries = other.filter(Boolean);
        const items = entries.slice(0, 8).map((entry) => {
          const dates = entry.match(/(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|present|current)/i)?.[0] ?? "";
          const rest = entry.replace(dates, "").trim();
          const [role, ...companyParts] = rest.split(/\s+[|–—-]\s+|\s+at\s+/i);
          return experienceItemSchema.parse({
            id: newId("exp"),
            role: (role ?? "").trim().slice(0, 120),
            company: companyParts.join(" - ").trim().slice(0, 120),
            startDate: dates.split(/[-–—]/)[0]?.trim() ?? "",
            endDate: dates.split(/[-–—]/)[1]?.trim() ?? "",
            current: /present|current/i.test(dates),
          });
        });
        // Attach bullets to the first entry when they follow the entries block.
        if (items.length === 0 && bullets.length > 0) {
          items.push(experienceItemSchema.parse({ id: newId("exp"), bullets }));
        } else if (items.length > 0 && bullets.length > 0) {
          items[0].bullets = bullets.slice(0, 6);
        }
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }
      case "projects": {
        const section = emptySection("projects", raw.title) as Extract<Section, { type: "projects" }>;
        const { bullets, other } = splitBullets(raw.lines);
        const items = other.filter(Boolean).slice(0, 6).map((entry, i) =>
          projectItemSchema.parse({
            id: newId("prj"),
            title: entry.slice(0, 120),
            bullets: i === 0 ? bullets.slice(0, 6) : [],
          })
        );
        section.items = items.length > 0 ? items : section.items;
        doc.sections.push(section);
        break;
      }
      case "certifications": {
        const section = emptySection("certifications", raw.title) as Extract<Section, { type: "certifications" }>;
        const { bullets, other } = splitBullets(raw.lines);
        const names = [...bullets, ...other].filter(Boolean).slice(0, 8);
        section.items = names.map((name) => {
          const date = name.match(/(19|20)\d{2}/)?.[0] ?? "";
          return certificationItemSchema.parse({
            id: newId("crt"),
            name: name.replace(/[([]?\s*(19|20)\d{2}\s*[)\]]?/, "").trim().slice(0, 140),
            date,
          });
        });
        doc.sections.push(section);
        break;
      }
      default: {
        break;
      }
    }
  }

  // Anything before/after recognized sections that looks like content gets a custom section.
  if (doc.sections.length === 0 && text.trim()) {
    const section = emptySection("custom", "Additional Information") as Extract<Section, { type: "custom" }>;
    const { bullets } = splitBullets(lines);
    section.items = [customItemSchema.parse({ id: newId("cus"), title: "Imported content", bullets: bullets.slice(0, 10) })];
    doc.sections.push(section);
    unassignedLines.push(...lines.filter((l) => l.trim()).slice(0, 40));
  }

  return {
    document: resumeDocumentSchema.parse(doc),
    unassignedLines,
  };
}
