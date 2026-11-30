/**
 * One-off maintenance: cleans test-artifact resumes out of the library and
 * keeps only the BEST copy of the user's real resume (renamed properly).
 * Uses the real API with the real session — no direct DB surgery.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function readEnv(key) {
  if (process.env[key]) return process.env[key];
  const envFile = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
  const m = new RegExp(`^${key}=(.*)$`, "m").exec(envFile);
  return m ? m[1].trim() : undefined;
}

const BASE = "http://localhost:3000";
const cookie =
  "cf_session=" +
  crypto
    .createHmac("sha256", readEnv("APP_SECRET") ?? "careerforge")
    .update(readEnv("APP_PASSWORD") ?? "")
    .digest("hex");
const headers = { Cookie: cookie, "Content-Type": "application/json" };

const JUNK = /^(Test Person|prod-test|dbg_|Maria Santos|\[DEMO DATA\])/i;

function score(doc) {
  let s = 0;
  for (const section of doc.sections ?? []) {
    if (section.type === "skills") s += (section.items ?? []).length * 2;
    if (section.type === "experience" || section.type === "projects")
      s += (section.items ?? []).reduce((n, i) => n + ((i.bullets ?? []).length), 0);
  }
  return s;
}

(async () => {
  const list = await (await fetch(`${BASE}/api/resumes`, { headers })).json();
  const resumes = list.resumes ?? [];
  console.log(`before: ${resumes.length} resumes`);

  const junk = resumes.filter((r) => JUNK.test(r.title));
  for (const r of junk) {
    await fetch(`${BASE}/api/resumes/${r.id}`, { method: "DELETE", headers });
    console.log(`deleted (test artifact): ${r.title} #${r.id}`);
  }

  // Real resumes: keep the best-parsed copy, delete stale duplicates of it.
  const real = resumes.filter((r) => !JUNK.test(r.title));
  const ranked = [...real].sort((a, b) => score(b.document) - score(a.document));
  for (const r of ranked.slice(1)) {
    await fetch(`${BASE}/api/resumes/${r.id}`, { method: "DELETE", headers });
    console.log(`deleted (stale copy, score ${score(r.document)}): ${r.title} #${r.id}`);
  }
  const best = ranked[0];
  if (best) {
    await fetch(`${BASE}/api/resumes/${best.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ title: "Resume - Armando Dazo Jr", isPrimary: true }),
    });
    console.log(`kept + renamed + set primary: #${best.id} (content score ${score(best.document)})`);
  }

  const after = await (await fetch(`${BASE}/api/resumes`, { headers })).json();
  console.log(`after: ${after.resumes.length} resume(s):`);
  for (const r of after.resumes) console.log("  -", r.title, "| primary:", r.isPrimary);
})();
