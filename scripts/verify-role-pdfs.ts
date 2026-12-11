import fs from "node:fs";
import path from "node:path";
import { extractPdfText } from "../src/lib/resume/parse";

const DIR = "C:/Users/Dazzo/Desktop/RESUME/CareerForge Generated";
const files = [
  "Armando_Dazo_Jr_Backend_Developer.pdf",
  "Armando_Dazo_Jr_FullStack_Developer.pdf",
  "Armando_Dazo_Jr_Frontend_Developer.pdf",
  "Armando_Dazo_Jr_Data_Entry_Specialist.pdf",
];

async function main() {
  for (const f of files) {
    const buf = fs.readFileSync(path.join(DIR, f));
    const text = await extractPdfText(Buffer.from(buf));
    const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
    console.log(`\n=== ${f} (${lines.length} lines) ===`);
    console.log(lines.slice(0, 10).join(" | "));
  }
}
main();
