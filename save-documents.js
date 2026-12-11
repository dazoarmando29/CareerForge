// save-documents.js
// Posts the 6 interview-prep markdown files to the CareerForge AI Documents API.
// CommonJS, global fetch (Node 18+). Sequential, one retry per document.

const fs = require("fs");
const path = require("path");

const API_URL = "http://localhost:3000/api/documents";
const SESSION_COOKIE =
  "cf_session=4bdf8b2ec32fa3f42068d40f962ceac0a133720011aee5b75e2b463d1629208c";
const OUTPUT_DIR = "C:\\Users\\Dazzo\\Desktop\\RESUME\\CareerForge Generated";

const DOCS = [
  {
    file: "01-Backend-Developer-Interview-Guide.md",
    title: "Backend Developer — Interview Questions & Answer Guides",
    role: "Backend Developer",
    section: "Interview Questions & Answer Guides",
  },
  {
    file: "02-Backend-Developer-Technical-QA.md",
    title: "Backend Developer — Technical Q&A",
    role: "Backend Developer",
    section: "Technical Q&A",
  },
  {
    file: "03-Backend-Developer-Coding-Exam.md",
    title: "Backend Developer — Coding Exam (Take-Home)",
    role: "Backend Developer",
    section: "Coding Exam",
  },
  {
    file: "04-FullStack-Developer-Interview-Guide.md",
    title: "Full-Stack Developer — Interview Questions & Answer Guides",
    role: "Full-Stack Developer",
    section: "Interview Questions & Answer Guides",
  },
  {
    file: "05-FullStack-Developer-Technical-QA.md",
    title: "Full-Stack Developer — Technical Q&A",
    role: "Full-Stack Developer",
    section: "Technical Q&A",
  },
  {
    file: "06-FullStack-Developer-Coding-Exam.md",
    title: "Full-Stack Developer — Coding Exam (Take-Home)",
    role: "Full-Stack Developer",
    section: "Coding Exam",
  },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function postDocument(doc, content) {
  const body = JSON.stringify({
    type: "interview-qa",
    title: doc.title,
    content,
    metadata: { role: doc.role, section: doc.section },
  });

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      Cookie: SESSION_COOKIE,
      "Content-Type": "application/json",
    },
    body,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return text;
}

async function main() {
  let saved = 0;
  let failed = 0;

  for (const doc of DOCS) {
    const filePath = path.join(OUTPUT_DIR, doc.file);
    const content = fs.readFileSync(filePath, "utf8");

    let done = false;
    for (let attempt = 1; attempt <= 2 && !done; attempt++) {
      try {
        const response = await postDocument(doc, content);
        console.log(`[OK]   ${doc.file} -> "${doc.title}" (attempt ${attempt})`);
        try {
          const parsed = JSON.parse(response);
          const id = parsed.id || parsed._id || parsed.document?.id || parsed.document?._id;
          if (id) console.log(`       saved with id: ${id}`);
        } catch {
          /* response wasn't JSON; the status code already confirmed success */
        }
        saved++;
        done = true;
      } catch (err) {
        console.error(`[FAIL] ${doc.file} (attempt ${attempt}): ${err.message}`);
        if (attempt === 2) failed++;
        else await sleep(1500);
      }
    }
    await sleep(300); // gentle pacing between documents
  }

  console.log(`\nDone. Saved: ${saved}/6. Failed: ${failed}/6.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exitCode = 1;
});
