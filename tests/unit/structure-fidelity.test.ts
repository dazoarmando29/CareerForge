import { describe, expect, it } from "vitest";
import { structureResumeText, assembleLogicalLines, parseEntryLine } from "@/lib/resume/structure";

/**
 * Fidelity regression tests built from real-world resume patterns (a styled
 * two-column PDF resume with glued fields, wrapped bullets, categorized skills,
 * and badge IDs). These pin the exact behaviors the importer must keep.
 */

const REAL_WORLD_RESUME = [
  "ARMANDO DAZO JR.",
  "Apalit, Pampanga, Philippines",
  "+639271630827|dazoarmando@gmail.com|linkedin.com/in/armando-dazo-jr",
  ".NET Backend Developer | ASP.NET Core | REST APIs | SQL Server | AWS",
  "SUMMARY",
  "Backend Developer with over 3 years of experience building and maintaining ASP.NET Core APIs, microservices, and SQL-backed",
  "enterprise applications. Skilled in C#, SQL Server, Entity Framework, REST API development, AWS EC2/S3 deployment, structured",
  "logging, and backend performance optimization.",
  "WORK EXPERIENCE",
  "Xentra Infotech Solutions Inc.|Backend DeveloperSep 2022 - Jan 2026",
  "• Built and maintained ASP.NET Core microservices supporting core business workflows, with focus on scalability, reliability, and",
  "maintainability.",
  "• Optimized SQL Server queries, reducing response times by over",
  "35%.",
  "XENTRA PROJECTS",
  "Primera Pay Digital Payment Platform | Backend DeveloperSep 2022 - Jan 2026",
  "RTBS Team",
  "• Developed backend services for a digital payment platform.",
  "• Integrated third-party payment APIs.",
  "SKILLS",
  "• Languages & Frameworks: C#, ASP.NET Core Web API, .NET 6/7/8, Entity Framework",
  "• Databases: SQL Server, MySQL, MongoDB",
  "• Cloud & Tools: AWS EC2, Git/GitHub, Visual",
  "Studio Code",
  "EDUCATION",
  "La Consolacion University Philippines|Bachelor of Science, Information TechnologyAug 2019 - Aug 2023",
  "CERTIFICATION",
  "• OWASP API Security Top 10 - APISec University: Aug 2023 Badge ID: 710dd55a-f787-4e59-9718-134f38cde236",
].join("\n");

describe("structureResumeText — real-world fidelity", () => {
  const { document: doc } = structureResumeText(REAL_WORLD_RESUME);

  it("captures the full contact block including bare profile links", () => {
    expect(doc.contact.fullName).toBe("ARMANDO DAZO JR.");
    expect(doc.contact.location).toContain("Apalit");
    expect(doc.contact.headline).toContain(".NET Backend Developer");
    expect(doc.contact.email).toBe("dazoarmando@gmail.com");
    expect(doc.contact.phone).toBe("+639271630827");
    expect(doc.contact.links.some((l) => l.url === "https://linkedin.com/in/armando-dazo-jr")).toBe(true);
  });

  it("merges wrapped bullets back into one complete bullet", () => {
    const exp = doc.sections.find((s) => s.type === "experience");
    if (!exp || exp.type !== "experience") throw new Error("missing experience");
    const bullets = exp.items[0].bullets;
    expect(bullets.some((b) => b.includes("reliability, and maintainability."))).toBe(true);
    expect(bullets.some((b) => b.includes("by over 35%."))).toBe(true);
    // Fragments must NOT exist as separate bullets.
    expect(bullets.some((b) => /^maintainability/.test(b))).toBe(false);
    expect(bullets.some((b) => /^35%/.test(b))).toBe(false);
  });

  it("splits company|role with glued month-year dates", () => {
    const exp = doc.sections.find((s) => s.type === "experience");
    if (!exp || exp.type !== "experience") throw new Error("missing experience");
    const item = exp.items[0];
    expect(item.company).toBe("Xentra Infotech Solutions Inc.");
    expect(item.role).toBe("Backend Developer");
    expect(item.startDate).toBe("Sep 2022");
    expect(item.endDate).toBe("Jan 2026");
    expect(item.current).toBe(false);
  });

  it("keeps project titles, role, dates, and team lines", () => {
    const proj = doc.sections.find((s) => s.type === "projects");
    if (!proj || proj.type !== "projects") throw new Error("missing projects");
    const item = proj.items[0];
    expect(item.title).toBe("Primera Pay Digital Payment Platform");
    expect(item.tech).toContain("Backend Developer");
    expect(item.tech).toContain("RTBS Team");
    expect(item.tech).toContain("Sep 2022");
    expect(item.bullets).toHaveLength(2);
  });

  it("keeps skill categories and merges wrapped skill names", () => {
    const skills = doc.sections.find((s) => s.type === "skills");
    if (!skills || skills.type !== "skills") throw new Error("missing skills");
    const names = skills.items.map((i) => i.name);
    expect(names).toContain("C#");
    expect(names).toContain("SQL Server");
    expect(names).toContain("Visual Studio Code"); // wrapped line merged
    expect(skills.items.find((i) => i.name === "C#")?.category).toBe("Languages & Frameworks");
    expect(skills.items.find((i) => i.name === "MongoDB")?.category).toBe("Databases");
  });

  it("splits education into school, degree, and glued dates", () => {
    const edu = doc.sections.find((s) => s.type === "education");
    if (!edu || edu.type !== "education") throw new Error("missing education");
    const item = edu.items[0];
    expect(item.school).toBe("La Consolacion University Philippines");
    expect(item.degree).toBe("Bachelor of Science, Information Technology");
    expect(item.startDate).toBe("Aug 2019");
    expect(item.endDate).toBe("Aug 2023");
  });

  it("extracts certification name, issuer, date, and badge id", () => {
    const cert = doc.sections.find((s) => s.type === "certifications");
    if (!cert || cert.type !== "certifications") throw new Error("missing certifications");
    const item = cert.items[0];
    expect(item.name).toBe("OWASP API Security Top 10");
    expect(item.issuer).toBe("APISec University");
    expect(item.date).toBe("Aug 2023");
    expect(item.credentialId).toBe("710dd55a-f787-4e59-9718-134f38cde236");
  });
});

describe("assembleLogicalLines", () => {
  it("never merges emails, URLs, or phone lines into neighbors", () => {
    const merged = assembleLogicalLines([
      "Juan Dela Cruz",
      "Aspiring IT Support Specialist",
      "juandc@example.com",
      "+63 917 555 0123",
      "https://github.com/juandc",
    ]);
    expect(merged).toHaveLength(5);
  });

  it("never merges comma lists into bullets", () => {
    const merged = assembleLogicalLines(["• Networking", "Python, SQL"]);
    expect(merged).toHaveLength(2);
  });

  it("merges short tails into bullets (wrapped item names)", () => {
    const merged = assembleLogicalLines(["• Cloud & Tools: AWS, Visual", "Studio Code"]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toContain("Visual Studio Code");
  });
});

describe("parseEntryLine", () => {
  it("handles company-first and role-first formats", () => {
    const a = parseEntryLine("Xentra Infotech Solutions Inc.|Backend DeveloperSep 2022 - Jan 2026");
    expect(a.primary).toContain("Xentra");
    expect(a.startDate).toBe("Sep 2022");
    const b = parseEntryLine("IT Support Intern - Acme Corp 2021 - 2022");
    expect(b.startDate).toBe("2021");
    expect(b.endDate).toBe("2022");
  });

  it("pulls credential ids out of jammed certification lines", () => {
    const c = parseEntryLine("OWASP API Security - APISec University: Aug 2023 Badge ID: abc123def456");
    expect(c.extra).toBe("abc123def456");
    expect(c.startDate).toBe("Aug 2023");
  });
});
