import fs from "node:fs";
import path from "node:path";
import { extractPdfText } from "../src/lib/resume/parse";
import { structureResumeText } from "../src/lib/resume/structure";

/** Fidelity check against the user's real resume PDF. */
async function main() {
  const file = path.join(process.env.TEMP!, "opencode", "armando-resume.pdf");
  const text = await extractPdfText(fs.readFileSync(file));
  const { document: doc } = structureResumeText(text);

  const exp = doc.sections.find((s) => s.type === "experience");
  const edu = doc.sections.find((s) => s.type === "education");
  const skills = doc.sections.find((s) => s.type === "skills");
  const proj = doc.sections.find((s) => s.type === "projects");
  const cert = doc.sections.find((s) => s.type === "certifications");

  const check = (label: string, ok: boolean, detail = "") =>
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);

  check("name", doc.contact.fullName === "ARMANDO DAZO JR.", doc.contact.fullName);
  check("headline", doc.contact.headline.includes(".NET Backend"), doc.contact.headline);
  check("location", doc.contact.location.includes("Apalit"), doc.contact.location);
  check("phone", doc.contact.phone.includes("639271630827"), doc.contact.phone);
  check("email", doc.contact.email === "dazoarmando@gmail.com", doc.contact.email);
  check("linkedin link", doc.contact.links.some((l) => l.url.includes("armando-dazo-jr")), doc.contact.links[0]?.url);

  const summary = doc.sections.find((s) => s.type === "summary");
  check("summary full", (summary && summary.type === "summary" && summary.text.length > 300) ?? false);

  const e0 = exp && exp.type === "experience" ? exp.items[0] : null;
  check("exp company", e0?.company === "Xentra Infotech Solutions Inc.", e0?.company ?? "");
  check("exp role", e0?.role === "Backend Developer", e0?.role ?? "");
  check("exp dates", e0?.startDate === "Sep 2022" && e0?.endDate === "Jan 2026", `${e0?.startDate} - ${e0?.endDate}`);
  check("exp bullets ≥ 7", (e0?.bullets.length ?? 0) >= 7, `${e0?.bullets.length} bullets`);
  check("bullets not split", !e0?.bullets.some((b) => /^(maintainability|35%|into the main)/i.test(b)), e0?.bullets[0]?.slice(0, 60));

  const p0 = proj && proj.type === "projects" ? proj.items[0] : null;
  check("project 1 title", p0?.title === "Primera Pay Digital Payment Platform", p0?.title ?? "");
  check("project 1 team+role", (p0?.tech ?? "").includes("RTBS Team") && (p0?.tech ?? "").includes("Backend Developer"), p0?.tech ?? "");
  check("project count ≥ 2", proj && proj.type === "projects" ? proj.items.length >= 2 : false, `${proj && proj.type === "projects" ? proj.items.length : 0} projects`);
  check("project bullets", (p0?.bullets.length ?? 0) >= 3, `${p0?.bullets.length} bullets`);

  const skillItems = skills && skills.type === "skills" ? skills.items : [];
  check("skills count ≥ 25", skillItems.length >= 25, `${skillItems.length} skills`);
  check("skill categories", skillItems.some((s) => s.category === "Languages & Frameworks") && skillItems.some((s) => s.category === "Databases"), [...new Set(skillItems.map((s) => s.category))].join(" / "));
  check("skill values clean", skillItems.some((s) => s.name === "C#") && skillItems.some((s) => s.name === "SQL Server"), skillItems.slice(0, 5).map((s) => s.name).join(", "));
  check("wrapped skill merged", skillItems.some((s) => s.name === "Visual Studio Code"), skillItems.find((s) => s.name.includes("Visual"))?.name ?? "");

  const e1 = edu && edu.type === "education" ? edu.items[0] : null;
  check("edu school", e1?.school === "La Consolacion University Philippines", e1?.school ?? "");
  check("edu degree", e1?.degree === "Bachelor of Science, Information Technology", e1?.degree ?? "");
  check("edu dates", e1?.startDate === "Aug 2019" && e1?.endDate === "Aug 2023", `${e1?.startDate} - ${e1?.endDate}`);

  const c0 = cert && cert.type === "certifications" ? cert.items[0] : null;
  check("cert name", c0?.name === "OWASP API Security Top 10", c0?.name ?? "");
  check("cert issuer", c0?.issuer === "APISec University", c0?.issuer ?? "");
  check("cert date", c0?.date === "Aug 2023", c0?.date ?? "");
  check("cert badge id", (c0?.credentialId ?? "").startsWith("710dd55a"), c0?.credentialId ?? "");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
