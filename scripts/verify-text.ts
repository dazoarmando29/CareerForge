import fs from "node:fs";
import { extractPdfText } from "../src/lib/resume/parse";

async function main() {
  const buf = fs.readFileSync("verify-output.pdf");
  const text = await extractPdfText(buf);
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  console.log("line count:", lines.length);
  console.log(
    "skills horizontal:",
    lines.some((l) => l.includes("HTML, CSS, JavaScript, PHP, MySQL, Git"))
  );
  console.log(lines.join(" | "));
}
main();
