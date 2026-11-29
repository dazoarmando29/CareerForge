/**
 * Resume import: server-side text extraction (PDF / DOCX / TXT / RTF) and
 * upload validation. Client-safe structuring/validation lives in
 * ./structure.ts (also used by in-browser OCR) and is re-exported here for
 * backwards compatibility.
 *
 * Legacy binary .doc and image OCR are intentionally NOT supported server-side
 * (see ROADMAP Phase 5): images are OCR'd in the browser, .doc gets a clear
 * typed error.
 */
import mammoth from "mammoth";
import {
  ResumeImportError,
  sanitizeExtractedText,
  type ImportFormat,
} from "./structure";

export {
  MAX_UPLOAD_BYTES,
  ResumeImportError,
  detectFormat,
  validateUpload,
  verifyMagicBytes,
  sanitizeExtractedText,
  stripRtfGroups,
  rtfToText,
  structureResumeText,
} from "./structure";
export type { ImportFormat } from "./structure";

// ---------------------------------------------------------------------------
// Text extraction
// ---------------------------------------------------------------------------

/**
 * PDF text extraction in an ISOLATED child process (scripts/extract-pdf.cjs).
 * Rationale: pdf-parse's bundled pdf.js mis-parses ("bad XRef entry") once PDF
 * rendering (pdfkit exports) and parsing share a process. Isolation keeps both
 * reliable. Falls back to in-process parsing if the helper cannot run.
 */
export async function extractPdfText(buffer: Buffer): Promise<string> {
  const { spawn } = await import("node:child_process");
  const path = await import("node:path");
  const script = path.join(process.cwd(), "scripts", "extract-pdf.cjs");

  return new Promise<string>((resolve, reject) => {
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(process.execPath, [script], { stdio: ["pipe", "pipe", "pipe"] });
    } catch {
      // Fall back to in-process parsing below.
      inProcessParse(buffer).then(resolve, reject);
      return;
    }

    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    const timer = setTimeout(() => {
      child.kill();
      reject(new ResumeImportError("PDF parsing timed out. The file may be too complex or damaged.", "parse-failed"));
    }, 45_000);

    child.stdout?.on("data", (c: Buffer) => stdout.push(c));
    child.stderr?.on("data", (c: Buffer) => stderr.push(c));
    child.on("error", () => {
      clearTimeout(timer);
      inProcessParse(buffer).then(resolve, reject);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const raw = Buffer.concat(stdout).toString("utf-8");
      try {
        const parsed = JSON.parse(raw) as { ok: boolean; text?: string; error?: string };
        if (parsed.ok) {
          resolve(parsed.text ?? "");
        } else {
          reject(new ResumeImportError(parsed.error ?? "Could not parse the PDF.", "parse-failed"));
        }
      } catch {
        if (code !== 0) {
          // Helper could not run (e.g. missing script) — try in-process.
          inProcessParse(buffer).then(resolve, reject);
        } else {
          reject(new ResumeImportError("Unexpected PDF parser output.", "parse-failed"));
        }
      }
    });

    child.stdin?.on("error", () => {
      clearTimeout(timer);
      inProcessParse(buffer).then(resolve, reject);
    });
    child.stdin?.end(buffer);
  });
}

async function inProcessParse(buffer: Buffer): Promise<string> {
  const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
  // Fresh Uint8Array copy: pdf.js misreads pooled Buffers (byteOffset ignored).
  const result = await pdfParse(new Uint8Array(buffer));
  return result.text ?? "";
}

export async function extractTextFromBuffer(
  buffer: Uint8Array,
  format: ImportFormat
): Promise<string> {
  switch (format) {
    case "pdf": {
      const text = sanitizeExtractedText(await extractPdfText(Buffer.from(buffer)));
      if (!text) {
        throw new ResumeImportError(
          "No selectable text found in the PDF. It may be a scanned image — use image OCR (PNG/JPG upload) or paste the text manually.",
          "empty"
        );
      }
      return text;
    }
    case "docx": {
      const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
      const text = sanitizeExtractedText(result.value ?? "");
      if (!text) {
        throw new ResumeImportError("No text found in the DOCX file.", "empty");
      }
      return text;
    }
    case "txt":
      return sanitizeExtractedText(Buffer.from(buffer).toString("utf-8"));
    case "rtf":
      return sanitizeExtractedText((await import("./structure")).rtfToText(Buffer.from(buffer).toString("utf-8")));
    case "doc":
      throw new ResumeImportError(
        "Legacy .doc files cannot be parsed reliably (binary format) and are not supported. Please save your resume as .docx, .pdf, an image (PNG/JPG), or paste the text manually.",
        "unsupported-type"
      );
    case "image":
      throw new ResumeImportError(
        "Images are OCR'd in your browser (choose the image option in the import panel) — they are not processed on the server.",
        "unsupported-type"
      );
    default:
      throw new ResumeImportError("Unsupported file type.", "unsupported-type");
  }
}
