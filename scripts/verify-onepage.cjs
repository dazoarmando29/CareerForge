const fs = require("node:fs");
const path = require("node:path");

// pdf-parse directly: this script ONLY parses (no pdfkit rendering in-process),
// so repeated parses are safe here.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

const DIR = "C:/Users/Dazzo/Desktop/RESUME/CareerForge Generated/One-Page Resumes";
const files = [
  "Armando_Dazo_Jr_Backend_Developer.pdf",
  "Armando_Dazo_Jr_FullStack_Developer.pdf",
  "Armando_Dazo_Jr_Frontend_Developer.pdf",
  "Armando_Dazo_Jr_Data_Entry_Specialist.pdf",
];

async function main() {
  for (const f of files) {
    const buf = fs.readFileSync(path.join(DIR, f));
    const parsed = await pdfParse(buf);
    const lines = parsed.text.split("\n").map((s) => s.trim()).filter(Boolean);
    // Mid-word break detector: suspicious single-letter/two-letter fragments
    // on their own line, or words split like "Adva nced".
    const fragments = lines.filter((l) => /^.{1,2}$/.test(l)).length;
    const pages = parsed.numpages;
    console.log(`${f}: ${pages} page(s) | ${lines.length} lines | suspicious fragments: ${pages === 1 && fragments <= 1 ? "NONE âœ“" : fragments}`);
    console.log(`  first lines: ${lines.slice(0, 5).join(" | ").slice(0, 220)}`);
    if (pages !== 1) console.log(`  *** NOT ONE PAGE ***`);
  }
}
main();

