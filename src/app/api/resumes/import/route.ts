import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";
import {
  extractTextFromBuffer,
  ResumeImportError,
  structureResumeText,
  validateUpload,
  verifyMagicBytes,
} from "@/lib/resume/parse";
import { toResumeDto } from "@/lib/resume/dto";
import { aiStructureResume } from "@/lib/ai/jobs";
import { resumeFingerprint } from "@/lib/resume/fingerprint";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Resume import (spec §5): accepts multipart file upload (PDF/DOCX/TXT/RTF)
 * or JSON `{ text }` for manually pasted content. Validates type/size/magic
 * bytes, extracts text, structures it heuristically, and stores the resume with
 * the raw extracted text so the user can correct parsing mistakes.
 */
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";
    let rawText = "";
    let source: "pdf" | "docx" | "txt" | "rtf" | "paste" = "paste";
    let filename = "";
    let useAi = false;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      useAi = form.get("useAi") === "true";
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "No file provided." }, { status: 400 });
      }
      filename = file.name;
      const format = validateUpload(file.name, file.size, file.type);
      const buffer = new Uint8Array(await file.arrayBuffer());
      verifyMagicBytes(buffer, format);
      rawText = await extractTextFromBuffer(buffer, format);
      source = format === "docx" ? "docx" : format === "pdf" ? "pdf" : format === "rtf" ? "rtf" : "txt";
    } else {
      const body = await req.json();
      useAi = body.useAi === true;
      if (typeof body.text !== "string" || body.text.trim().length < 20) {
        return NextResponse.json(
          { error: "Please paste at least a few lines of resume text." },
          { status: 400 }
        );
      }
      rawText = body.text;
      source = "paste";
    }

    // Structure: AI when requested and available (maximum fidelity), otherwise
    // the deterministic parser. AI failures fall back with a clear warning.
    let aiWarning: string | null = null;
    let document;
    let unassignedLines: string[] = [];
    if (useAi) {
      try {
        document = await aiStructureResume(rawText);
        // Contact redaction may be active for AI calls (privacy setting) — the
        // local extractor handles the contact block reliably, so overlay it to
        // keep BOTH: redaction on the wire and exact contact details on file.
        const local = structureResumeText(rawText);
        document = { ...document, contact: local.document.contact };
      } catch (err) {
        aiWarning = `AI structuring unavailable — imported with the standard parser instead: ${err instanceof Error ? err.message : String(err)}`;
      }
    }
    if (!document) {
      const structured = structureResumeText(rawText);
      document = structured.document;
      unassignedLines = structured.unassignedLines;
    }
    const title =
      (filename ? filename.replace(/\.[^.]+$/, "") : "") ||
      (document.contact.fullName ? `${document.contact.fullName} — Resume` : "Imported Resume");

    // Duplicate prevention: if identical content already exists in the library,
    // do NOT create another copy — touch the existing one and say so clearly.
    const fingerprint = resumeFingerprint(document);
    const existingRows = await db.select().from(resume);
    const duplicate = existingRows.find(
      (r) => !r.archivedAt && resumeFingerprint(parseResumeDocument(r.document)) === fingerprint
    );
    if (duplicate) {
      const [updated] = await db
        .update(resume)
        .set({ updatedAt: Date.now() })
        .where(eq(resume.id, duplicate.id))
        .returning();
      return NextResponse.json({
        resume: toResumeDto(updated),
        unassignedLines: unassignedLines.slice(0, 40),
        aiWarning,
        duplicateOfId: duplicate.id,
        message: `This resume is already in your library as "${duplicate.title}" — no duplicate was created.`,
      });
    }

    const [row] = await db
      .insert(resume)
      .values({
        title: title.slice(0, 200),
        document: JSON.stringify(document),
        importedFrom: source,
        originalText: rawText.slice(0, 200_000),
        isPrimary: false,
      })
      .returning();

    return NextResponse.json({
      resume: toResumeDto(row),
      unassignedLines: unassignedLines.slice(0, 40),
      aiWarning,
      message: useAi && !aiWarning
        ? "AI structuring complete — every detail was preserved and schema-validated. Please review the extracted fields beside the original text."
        : "Import complete. Review the extracted fields beside the original text and correct any parsing mistakes before continuing.",
    });
  } catch (err) {
    if (err instanceof ResumeImportError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    return NextResponse.json(
      { error: `Import failed: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
