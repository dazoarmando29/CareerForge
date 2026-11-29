/**
 * Regenerate the exact resume that exposed the vertical-skills PDF bug
 * (skills WITHOUT categories) for visual verification.
 * Run: npx tsx scripts/render-verify.ts
 */
import { renderResumePdf } from "../src/lib/resume/renderPdf";
import { renderResumeDocx } from "../src/lib/resume/renderDocx";
import { parseResumeDocument, emptySection } from "../src/types/resume";
import fs from "node:fs";
import path from "node:path";

const doc = parseResumeDocument({
  contact: {
    fullName: "Maria Santos",
    headline: "Aspiring Junior Web Developer",
    email: "maria.santos@example.com",
    phone: "+63 917 555 1234",
    location: "Pasig City, Philippines",
    links: [],
  },
  sections: [
    {
      ...emptySection("summary", "Professional Summary"),
      text: "Motivated IT graduate seeking a junior web developer role.",
    },
    {
      ...emptySection("experience", "Work Experience"),
      items: [
        {
          id: "e1",
          role: "IT Intern",
          company: "ABC Technologies",
          location: "",
          startDate: "Jan 2023",
          endDate: "Apr 2023",
          current: false,
          bullets: [
            "Assisted in building internal tools using HTML and CSS",
            "Responsible for updating the company website content",
          ],
        },
      ],
    },
    {
      ...emptySection("education", "Education"),
      items: [
        {
          id: "d1",
          degree: "BS Information Technology",
          school: "Sample University",
          location: "",
          startDate: "2020",
          endDate: "2024",
          details: [],
        },
      ],
    },
    {
      ...emptySection("skills", "Technical Skills"),
      // No categories — the case that rendered vertically before the fix.
      items: [
        { id: "s1", name: "HTML", level: "", category: "" },
        { id: "s2", name: "CSS", level: "", category: "" },
        { id: "s3", name: "JavaScript", level: "", category: "" },
        { id: "s4", name: "PHP", level: "", category: "" },
        { id: "s5", name: "MySQL", level: "", category: "" },
        { id: "s6", name: "Git", level: "", category: "" },
      ],
    },
    {
      ...emptySection("skills", "Categorized Skills"),
      items: [
        { id: "s7", name: "Windows Troubleshooting", level: "Intermediate", category: "IT Support" },
        { id: "s8", name: "Excel", level: "Basic", category: "Tools" },
      ],
    },
  ],
});

async function main() {
  const pdf = await renderResumePdf(doc);
  fs.writeFileSync(path.join(process.cwd(), "verify-output.pdf"), pdf);
  const docx = await renderResumeDocx(doc);
  fs.writeFileSync(path.join(process.cwd(), "verify-output.docx"), docx);
  console.log(`wrote verify-output.pdf (${pdf.length} bytes) and verify-output.docx (${docx.length} bytes)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
