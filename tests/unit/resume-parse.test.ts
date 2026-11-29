/**
 * Unit tests for the resume import pipeline: src/lib/resume/parse.ts.
 *
 * Covers RTF conversion, text sanitization, upload validation (size / type /
 * magic bytes) and the heuristic structuring of plain text into a draft
 * ResumeDocument. Binary extraction (PDF/DOCX) is skipped on purpose — it needs
 * real binary fixtures; only the "doc"/"image" rejection paths are covered
 * because they throw before touching the buffer.
 */
import { describe, it, expect } from "vitest";
import {
  detectFormat,
  extractTextFromBuffer,
  MAX_UPLOAD_BYTES,
  ResumeImportError,
  rtfToText,
  sanitizeExtractedText,
  structureResumeText,
  validateUpload,
  verifyMagicBytes,
} from "@/lib/resume/parse";
import {
  resumeDocumentSchema,
  type ResumeDocument,
  type Section,
} from "@/types/resume";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sectionOfType<T extends Section["type"]>(
  doc: ResumeDocument,
  type: T
): Extract<Section, { type: T }> {
  const section = doc.sections.find(
    (s): s is Extract<Section, { type: T }> => s.type === type
  );
  if (!section) throw new Error(`expected a "${type}" section in the document`);
  return section;
}

function importErrorFrom(fn: () => unknown): ResumeImportError {
  try {
    fn();
  } catch (e) {
    if (e instanceof ResumeImportError) return e;
    throw new Error(`expected ResumeImportError, got: ${String(e)}`);
  }
  throw new Error("expected ResumeImportError, but nothing was thrown");
}

async function importErrorFromAsync(
  fn: () => Promise<unknown>
): Promise<ResumeImportError> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof ResumeImportError) return e;
    throw new Error(`expected ResumeImportError, got: ${String(e)}`);
  }
  throw new Error("expected ResumeImportError, but nothing was thrown");
}

const SAMPLE_RESUME = [
  "Juan Dela Cruz",
  "Aspiring IT Support Specialist",
  "juandelacruz@example.com",
  "+63 917 555 0123",
  "https://github.com/juandc",
  "",
  "Professional Summary",
  "Motivated IT graduate with hands-on lab experience supporting Windows and networks.",
  "",
  "Work Experience",
  "IT Support Intern - Acme Corp 2021 - 2022",
  "- Set up 30 laptops for new hires",
  "• Reduced ticket response time by 20 percent",
  "",
  "Education",
  "BS Information Technology 2019 - 2023",
  "",
  "Technical Skills",
  "- Windows 11",
  "- Networking",
  "Python, SQL",
].join("\n");

// ---------------------------------------------------------------------------
// rtfToText
// ---------------------------------------------------------------------------

describe("rtfToText", () => {
  it("strips control words and group braces", () => {
    expect(rtfToText("{\\rtf1\\ansi Hello world}")).toBe("Hello world");
    expect(rtfToText("{\\b Bold} normal")).toBe("Bold normal");
  });

  it("converts \\'hh hex escapes to characters", () => {
    expect(rtfToText("caf\\'e9 au lait")).toBe("café au lait");
    expect(rtfToText("caf\\'E9 au lait")).toBe("café au lait");
  });

  it("converts \\uN unicode escapes to characters", () => {
    expect(rtfToText("caf\\u233?")).toBe("café");
  });

  it("converts \\line and \\par to newlines", () => {
    const text = rtfToText("one\\par two\\line three");
    expect(text.split("\n").map((l) => l.trim())).toEqual(["one", "two", "three"]);
  });

  it("removes binary picture groups entirely", () => {
    expect(rtfToText("{\\*\\pict\\wmetafile8 01020304deadbeef}}")).toBe("");
    expect(rtfToText("{\\*\\shppict {junk}}done")).toBe("done");
  });

  it("returns trimmed plain text for a small Word-style RTF document", () => {
    const rtf =
      "{\\rtf1\\ansi\\deff0 Juan Dela Cruz\\par juan\\'40example.com\\line}";
    const text = rtfToText(rtf);
    expect(text.split("\n").map((l) => l.trim())).toEqual([
      "Juan Dela Cruz",
      "juan@example.com",
    ]);
  });

  // Non-text groups (font tables, colour tables, pictures) must be dropped
  // whole — font names and binary data never leak into imported text.
  it("drops non-text group contents (font table, colour table)", () => {
    expect(rtfToText("{\\fonttbl{\\f0 Arial;}}Hello")).toBe("Hello");
    expect(rtfToText("{\\colortbl ;}text")).toBe("text");
  });

  // Nested shppict/pict wrapper groups are dropped whole with no stray debris.
  it("drops nested shppict/pict groups completely", () => {
    expect(rtfToText("{\\*\\shppict{\\*\\pict\\wmetafile8 0102}}done")).toBe("done");
  });
});

// ---------------------------------------------------------------------------
// sanitizeExtractedText
// ---------------------------------------------------------------------------

describe("sanitizeExtractedText", () => {
  it("strips control characters, normalizes CRLF and trims", () => {
    expect(sanitizeExtractedText(" line1\r\nline2\u0000\u0007\rline3  ")).toBe(
      "line1\nline2\nline3"
    );
  });

  it("collapses runs of 4+ blank lines down to 3", () => {
    expect(sanitizeExtractedText("a\n\n\n\n\n\nb")).toBe("a\n\n\nb");
  });

  it("keeps tabs and single newlines intact", () => {
    expect(sanitizeExtractedText("col1\tcol2\nnext")).toBe("col1\tcol2\nnext");
  });
});

// ---------------------------------------------------------------------------
// detectFormat / validateUpload / verifyMagicBytes
// ---------------------------------------------------------------------------

describe("detectFormat", () => {
  it("detects supported formats by extension", () => {
    expect(detectFormat("resume.pdf")).toBe("pdf");
    expect(detectFormat("resume.docx")).toBe("docx");
    expect(detectFormat("resume.DOCX")).toBe("docx");
    expect(detectFormat("resume.txt")).toBe("txt");
    expect(detectFormat("resume.text")).toBe("txt");
    expect(detectFormat("resume.rtf")).toBe("rtf");
    expect(detectFormat("old-file.doc")).toBe("doc");
    expect(detectFormat("photo.png")).toBe("image");
    expect(detectFormat("photo.JPG")).toBe("image");
    expect(detectFormat("photo.jpeg")).toBe("image");
  });

  it("falls back to the mime type when the extension is unknown", () => {
    expect(detectFormat("resume", "application/pdf")).toBe("pdf");
    expect(
      detectFormat(
        "resume",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toBe("docx");
    expect(detectFormat("resume", "text/plain")).toBe("txt");
    expect(detectFormat("resume", "application/octet-stream")).toBeNull();
    expect(detectFormat("resume")).toBeNull();
  });
});

describe("validateUpload", () => {
  it("accepts PDF, DOCX, TXT and RTF by extension", () => {
    expect(validateUpload("resume.pdf", 1024)).toBe("pdf");
    expect(validateUpload("resume.docx", 1024)).toBe("docx");
    expect(validateUpload("resume.txt", 1024)).toBe("txt");
    expect(validateUpload("resume.rtf", 1024)).toBe("rtf");
  });

  it("rejects files over 10 MB with code 'too-large'", () => {
    const err = importErrorFrom(() =>
      validateUpload("resume.pdf", MAX_UPLOAD_BYTES + 1)
    );
    expect(err.code).toBe("too-large");
    expect(err.message).toMatch(/MB/);
  });

  it("accepts a file exactly at the 10 MB limit", () => {
    expect(validateUpload("resume.pdf", MAX_UPLOAD_BYTES)).toBe("pdf");
  });

  it("rejects empty files with code 'empty'", () => {
    expect(importErrorFrom(() => validateUpload("resume.pdf", 0)).code).toBe(
      "empty"
    );
  });

  it("rejects unknown extensions with code 'unsupported-type'", () => {
    expect(
      importErrorFrom(() => validateUpload("resume.xyz", 1024)).code
    ).toBe("unsupported-type");
    expect(
      importErrorFrom(() => validateUpload("resume.zip", 1024)).code
    ).toBe("unsupported-type");
  });

  it("checks size before type", () => {
    expect(importErrorFrom(() => validateUpload("resume.xyz", 0)).code).toBe(
      "empty"
    );
  });
});

describe("verifyMagicBytes", () => {
  const bytes = (s: string): Uint8Array => new TextEncoder().encode(s);

  it("accepts real PDF / DOCX / RTF / TXT headers", () => {
    expect(() => verifyMagicBytes(bytes("%PDF-1.7\n..."), "pdf")).not.toThrow();
    expect(() => verifyMagicBytes(bytes("PK\u0003\u0004zip"), "docx")).not.toThrow();
    expect(() => verifyMagicBytes(bytes("{\\rtf1\\ansi}"), "rtf")).not.toThrow();
    expect(() => verifyMagicBytes(bytes("plain text"), "txt")).not.toThrow();
    expect(() => verifyMagicBytes(bytes("anything at all"), "txt")).not.toThrow();
  });

  it("rejects a PDF whose content does not start with %PDF (code 'bad-magic')", () => {
    const err = importErrorFrom(() =>
      verifyMagicBytes(bytes("<html>not a pdf</html>"), "pdf")
    );
    expect(err.code).toBe("bad-magic");
  });

  it("rejects mismatched DOCX and RTF content with code 'bad-magic'", () => {
    expect(
      importErrorFrom(() => verifyMagicBytes(bytes("%PDF-1.7"), "docx")).code
    ).toBe("bad-magic");
    expect(
      importErrorFrom(() => verifyMagicBytes(bytes("plain"), "rtf")).code
    ).toBe("bad-magic");
  });

  it("never accepts 'doc' or 'image' buffers (unsupported formats)", () => {
    expect(
      importErrorFrom(() => verifyMagicBytes(bytes("\u00d0\u00cf\u0011\u00e0"), "doc")).code
    ).toBe("bad-magic");
    expect(
      importErrorFrom(() => verifyMagicBytes(bytes("\u0089PNG"), "image")).code
    ).toBe("bad-magic");
  });
});

// ---------------------------------------------------------------------------
// extractTextFromBuffer — rejection paths only (no binary fixtures)
// ---------------------------------------------------------------------------

describe("extractTextFromBuffer (rejection paths)", () => {
  it("rejects legacy .doc with code 'unsupported-type' without reading the buffer", async () => {
    const err = await importErrorFromAsync(() =>
      extractTextFromBuffer(new Uint8Array(0), "doc")
    );
    expect(err.code).toBe("unsupported-type");
    expect(err.message).toMatch(/\.doc/i);
  });

  it("rejects images with code 'unsupported-type' without reading the buffer", async () => {
    const err = await importErrorFromAsync(() =>
      extractTextFromBuffer(new Uint8Array(0), "image")
    );
    expect(err.code).toBe("unsupported-type");
    expect(err.message).toMatch(/OCR|image/i);
  });

  it("extracts plain text from TXT buffers", async () => {
    const buffer = new TextEncoder().encode("hello\r\nworld");
    await expect(extractTextFromBuffer(buffer, "txt")).resolves.toBe(
      "hello\nworld"
    );
  });

  it("extracts plain text from RTF buffers", async () => {
    const buffer = new TextEncoder().encode("{\\rtf1\\ansi Hello}");
    await expect(extractTextFromBuffer(buffer, "rtf")).resolves.toBe("Hello");
  });
});

// ---------------------------------------------------------------------------
// structureResumeText
// ---------------------------------------------------------------------------

describe("structureResumeText", () => {
  const { document, unassignedLines } = structureResumeText(SAMPLE_RESUME);

  it("produces a document that parses under resumeDocumentSchema", () => {
    expect(() => resumeDocumentSchema.parse(document)).not.toThrow();
    expect(document.meta.templateId).toBe("classic-ats");
    expect(unassignedLines).toEqual([]);
  });

  it("fills contact name, email, phone, headline and links", () => {
    expect(document.contact.fullName).toBe("Juan Dela Cruz");
    expect(document.contact.email).toBe("juandelacruz@example.com");
    expect(document.contact.phone).toBe("+63 917 555 0123");
    expect(document.contact.headline).toBe("Aspiring IT Support Specialist");
    expect(document.contact.links).toHaveLength(1);
    expect(document.contact.links[0]?.label).toBe("GitHub");
    expect(document.contact.links[0]?.url).toBe("https://github.com/juandc");
  });

  it("types the sections from their headings, in document order", () => {
    expect(document.sections.map((s) => s.type)).toEqual([
      "summary",
      "experience",
      "education",
      "skills",
    ]);
  });

  it("extracts the professional summary text", () => {
    const summary = sectionOfType(document, "summary");
    expect(summary.title).toBe("Professional Summary");
    expect(summary.text).toBe(
      "Motivated IT graduate with hands-on lab experience supporting Windows and networks."
    );
  });

  it("parses experience entries and attaches bullet lines", () => {
    const experience = sectionOfType(document, "experience");
    expect(experience.items).toHaveLength(1);
    const item = experience.items[0];
    expect(item.role).toBe("IT Support Intern");
    expect(item.company).toBe("Acme Corp");
    expect(item.startDate).toBe("2021");
    expect(item.endDate).toBe("2022");
    expect(item.current).toBe(false);
    expect(item.bullets).toEqual([
      "Set up 30 laptops for new hires",
      "Reduced ticket response time by 20 percent",
    ]);
  });

  it("parses education entries with dates", () => {
    const education = sectionOfType(document, "education");
    expect(education.items).toHaveLength(1);
    const item = education.items[0];
    expect(item.degree).toBe("BS Information Technology");
    expect(item.startDate).toBe("2019");
    expect(item.endDate).toBe("2023");
  });

  it("extracts skills as item names from bullets and comma lists", () => {
    const skills = sectionOfType(document, "skills");
    expect(skills.items.map((i) => i.name)).toEqual([
      "Windows 11",
      "Networking",
      "Python",
      "SQL",
    ]);
  });

  it("honours an explicit templateId argument", () => {
    const { document: doc } = structureResumeText(SAMPLE_RESUME, "modern-ats");
    expect(doc.meta.templateId).toBe("modern-ats");
  });

  it("falls back to a custom section for unstructured text", () => {
    const result = structureResumeText(
      "Loose paragraph of notes with no recognised headings at all."
    );
    expect(result.document.sections).toHaveLength(1);
    expect(result.document.sections[0].type).toBe("custom");
    expect(result.document.sections[0].title).toBe("Additional Information");
    expect(result.unassignedLines.length).toBeGreaterThan(0);
  });
});
