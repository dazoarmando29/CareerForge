import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { resume } from "@/db/schema";
import {
  extractTextFromBuffer,
  ResumeImportError,
  structureResumeText,
  validateUpload,
  verifyMagicBytes,
} from "@/lib/resume/parse";
import { toResumeDto } from "@/lib/resume/dto";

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

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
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
      if (typeof body.text !== "string" || body.text.trim().length < 20) {
        return NextResponse.json(
          { error: "Please paste at least a few lines of resume text." },
          { status: 400 }
        );
      }
      rawText = body.text;
      source = "paste";
    }

    const { document, unassignedLines } = structureResumeText(rawText);
    const title =
      (filename ? filename.replace(/\.[^.]+$/, "") : "") ||
      (document.contact.fullName ? `${document.contact.fullName} — Resume` : "Imported Resume");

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
      message:
        "Import complete. Review the extracted fields beside the original text and correct any parsing mistakes before continuing.",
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
