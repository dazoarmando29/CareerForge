// Save the 6 interview prep packs into the CareerForge AI Documents library.
// CommonJS, global fetch (Node 18+). Posts sequentially, retries once on failure.
const fs = require("fs");
const path = require("path");

const API_URL = "http://localhost:3000/api/documents";
const SESSION_COOKIE =
  "cf_session=4bdf8b2ec32fa3f42068d40f962ceac0a133720011aee5b75e2b463d1629208c";
const OUTPUT_DIR = "C:\\Users\\Dazzo\\Desktop\\RESUME\\CareerForge Generated";

const DOCS = [
  {
    file: "07-Frontend-Developer-Interview-Guide.md",
    title: "07 - Frontend Developer Interview Guide",
    role: "Frontend Developer",
    section: "Interview Questions & Answer Guides",
  },
  {
    file: "08-Frontend-Developer-Technical-QA.md",
    title: "08 - Frontend Developer Technical Q&A",
    role: "Frontend Developer",
    section: "Technical Q&A",
  },
  {
    file: "09-Frontend-Developer-Coding-Exam.md",
    title: "09 - Frontend Developer Coding Exam",
    role: "Frontend Developer",
    section: "Coding Exam",
  },
  {
    file: "10-Data-Entry-Interview-Guide.md",
    title: "10 - Data Entry Specialist Interview Guide",
    role: "Data Entry Specialist",
    section: "Interview Questions & Answer Guides",
  },
  {
    file: "11-Data-Entry-Technical-QA.md",
    title: "11 - Data Entry Specialist Technical Q&A",
    role: "Data Entry Specialist",
    section: "Technical Q&A",
  },
  {
    file: "12-Data-Entry-Coding-Exam.md",
    title: "12 - Data Entry Specialist Coding Exam",
    role: "Data Entry Specialist",
    section: "Coding Exam",
  },
];

async function postDoc(doc) {
  const content = fs.readFileSync(path.join(OUTPUT_DIR, doc.file), "utf8");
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

async function postDocWithRetry(doc) {
  try {
    return await postDoc(doc);
  } catch (err) {
    console.warn(`  first attempt failed (${err.message}) — retrying once...`);
    return await postDoc(doc); // one retry; throws if it fails again
  }
}

(async () => {
  let ok = 0;
  let failed = 0;
  for (const doc of DOCS) {
    process.stdout.write(`Saving "${doc.title}" ... `);
    try {
      const raw = await postDocWithRetry(doc);
      let id = "";
      try {
        const parsed = JSON.parse(raw);
        id = parsed.id || parsed.document?.id || parsed.data?.id || "";
      } catch (_) {
        /* non-JSON response body; fine */
      }
      console.log(`OK${id ? ` (id: ${id})` : ""}`);
      ok++;
    } catch (err) {
      console.log(`FAILED — ${err.message}`);
      failed++;
    }
  }
  console.log(`\nDone: ${ok} saved, ${failed} failed.`);
  process.exit(failed > 0 ? 1 : 0);
})();
