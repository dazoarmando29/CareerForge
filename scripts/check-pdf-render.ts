/**
 * Manual rendering verification utility (see TESTING.md):
 * generates PDFs for sample templates and checks they contain selectable text.
 * Run: npx tsx scripts/check-pdf-render.ts
 */
import { renderResumePdf } from "../src/lib/resume/renderPdf";
import { extractPdfText } from "../src/lib/resume/parse";
import { parseResumeDocument, emptySection } from "../src/types/resume";
import { getTemplate } from "../src/lib/resume/templates";
import fs from "node:fs";
import path from "node:path";

async function main() {
  const doc = parseResumeDocument({
    contact: {
      fullName: "Maria Santos",
      headline: "Aspiring Junior Web Developer",
      email: "maria.santos@example.com",
      phone: "+63 917 555 1234",
      location: "Pasig City, Philippines",
      links: [{ id: "l1", label: "GitHub", url: "https://github.com/mariasantos" }],
    },
    sections: [
      { ...emptySection("summary", "Professional Summary"), text: "Motivated IT graduate seeking a junior web developer role." },
      {
        ...emptySection("experience", "Work Experience"),
        items: [
          {
            id: "e1",
            role: "IT Intern",
            company: "ABC Technologies",
            location: "Manila",
            startDate: "Jan 2023",
            endDate: "Apr 2023",
            current: false,
            bullets: ["Assisted in building internal tools using HTML and CSS", "Updated website content"],
          },
        ],
      },
      {
        ...emptySection("education", "Education"),
        items: [{ id: "d1", degree: "BS Information Technology", school: "Sample University", location: "", startDate: "2020", endDate: "2024", details: [] }],
      },
      {
        ...emptySection("skills", "Technical Skills"),
        items: [
          { id: "s1", name: "HTML", level: "", category: "Web" },
          { id: "s2", name: "CSS", level: "", category: "Web" },
          { id: "s3", name: "JavaScript", level: "", category: "Web" },
        ],
      },
    ],
  });

  for (const templateId of ["classic-ats", "software-developer", "corporate-pro"]) {
    doc.meta.templateId = templateId;
    const buf = await renderResumePdf(doc, getTemplate(templateId));
    const out = path.join(__dirname, `..`, `verify-${templateId}.pdf`);
    fs.writeFileSync(out, buf);
    // Parse through the isolated extractor (in-process pdf.js after pdfkit
    // rendering is unreliable — see scripts/extract-pdf.cjs).
    const text = await extractPdfText(buf);
    const ok = text.includes("Maria Santos") && text.includes("IT Intern");
    console.log(`${templateId}: ${buf.length} bytes, selectable-text=${ok ? "YES" : "NO"}`);
    if (!ok) process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
