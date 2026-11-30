import fs from "node:fs";
import path from "node:path";
import { extractPdfText, structureResumeText } from "../src/lib/resume/parse";

async function main() {
  const file = path.join(process.env.TEMP!, "opencode", "armando-resume.pdf");
  const buf = fs.readFileSync(file);
  const text = await extractPdfText(buf);
  fs.writeFileSync(path.join(process.env.TEMP!, "opencode", "armando-raw.txt"), text);
  console.log("=== RAW TEXT (first 2200 chars) ===");
  console.log(text.slice(0, 2200));
  console.log("=== STRUCTURED DUMP ===");
  const { document } = structureResumeText(text);
  console.log(JSON.stringify(document, null, 1).slice(0, 3000));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
