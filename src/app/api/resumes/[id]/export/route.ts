import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { resume } from "@/db/schema";
import { parseResumeDocument } from "@/types/resume";
import { renderResumePdf } from "@/lib/resume/renderPdf";
import { renderResumeDocx } from "@/lib/resume/renderDocx";
import { resumeToPlainText } from "@/lib/resume/exportValidation";
import { safeFilename } from "@/lib/utils";

// Never cache this route — responses contain live database state.
export const dynamic = "force-dynamic";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Resume export (spec §8): PDF (selectable text), DOCX, TXT, JSON backup.
 * `?name=` customizes the file name (FullName_Company_Position_Resume style);
 * the extension is appended automatically. `?template=` exports with a
 * specific template's design without changing the stored resume.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") ?? "pdf").toLowerCase();
  const customName = searchParams.get("name");
  const templateOverride = searchParams.get("template");

  const [row] = await db.select().from(resume).where(eq(resume.id, id)).limit(1);
  if (!row) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  const doc = parseResumeDocument(row.document);
  if (templateOverride && templateOverride !== doc.meta.templateId) {
    doc.meta.templateId = templateOverride;
  }

  const baseName = safeFilename(
    customName || [doc.contact.fullName || row.title, "Resume"].join("_")
  );

  try {
    switch (format) {
      case "pdf": {
        const buffer = await renderResumePdf(doc);
        return new NextResponse(new Uint8Array(buffer), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${baseName}.pdf"`,
            "Content-Length": String(buffer.length),
            "Cache-Control": "no-store",
          },
        });
      }
      case "docx": {
        const buffer = await renderResumeDocx(doc);
        return new NextResponse(new Uint8Array(buffer), {
          headers: {
            "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "Content-Disposition": `attachment; filename="${baseName}.docx"`,
            "Content-Length": String(buffer.length),
            "Cache-Control": "no-store",
          },
        });
      }
      case "txt": {
        const text = resumeToPlainText(doc);
        return new NextResponse(text, {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Content-Disposition": `attachment; filename="${baseName}.txt"`,
          },
        });
      }
      case "json": {
        const payload = JSON.stringify(
          {
            exportedBy: "CareerForge AI",
            exportedAt: new Date().toISOString(),
            title: row.title,
            document: doc,
          },
          null,
          2
        );
        return new NextResponse(payload, {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="${baseName}_backup.json"`,
          },
        });
      }
      default:
        return NextResponse.json(
          { error: `Unsupported format "${format}". Use pdf, docx, txt, or json.` },
          { status: 400 }
        );
    }
  } catch (err) {
    return NextResponse.json(
      { error: `Export failed: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
