/**
 * Builds 4 role-tailored ONE-PAGE resumes from Armando Dazo Jr.'s REAL
 * experience and saves them into CareerForge (API), then exports PDF/DOCX/TXT
 * to Desktop. Facts never change — only emphasis does.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const BASE = "http://localhost:3000";
const OUT = "C:\\Users\\Dazzo\\Desktop\\RESUME\\Final One-Page Resumes";

function readEnv(key) {
  if (process.env[key]) return process.env[key];
  const envFile = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
  const m = new RegExp(`^${key}=(.*)$`, "m").exec(envFile);
  return m ? m[1].trim() : undefined;
}
const cookie =
  "cf_session=" +
  crypto.createHmac("sha256", readEnv("APP_SECRET") || "careerforge")
    .update(readEnv("APP_PASSWORD") || "").digest("hex");
const H = { Cookie: cookie, "Content-Type": "application/json" };

const CONTACT = {
  fullName: "Armando Dazo Jr.",
  email: "dazoarmando@gmail.com",
  phone: "+639271630827",
  location: "Apalit, Pampanga, Philippines",
  links: [{ id: "lnk1", label: "LinkedIn", url: "https://linkedin.com/in/armando-dazo-jr" }],
};
const CERTS = [
  { id: "c1", name: "OWASP API Security Top 10", issuer: "APISec University", date: "Aug 2023", credentialId: "" },
];
const EDUCATION = [
  {
    id: "edu1",
    degree: "BS Information Technology",
    school: "La Consolacion University Philippines",
    location: "",
    startDate: "Aug 2019",
    endDate: "Aug 2023",
    details: [],
  },
];

const skill = (name, category) => ({ id: "k" + name.replace(/\W/g, ""), name, category, level: "" });

function doc({ headline, summary, skills, experienceBullets, projectsItems, template, bodySize = 9.5 }) {
  return {
    contact: { ...CONTACT, headline },
    meta: {
      templateId: template.id,
      typography: { fontFamily: template.font, bodySize, headingSize: bodySize + 2, lineHeight: 1.22 },
      page: { size: "A4", marginMm: 12 },
      colors: template.colors,
      photo: null,
      showPhoto: false,
    },
    sections: [
      { id: "s1", type: "summary", title: "Professional Summary", visible: true, text: summary },
      {
        id: "s2",
        type: "experience",
        title: "Work Experience",
        visible: true,
        items: [
          {
            id: "e1",
            role: "Backend Developer",
            company: "Xentra Infotech Solutions Inc.",
            location: "",
            startDate: "Sep 2022",
            endDate: "Jan 2026",
            current: false,
            bullets: experienceBullets,
          },
        ],
      },
      { id: "s3", type: "projects", title: "Projects", visible: true, items: projectsItems },
      { id: "s4", type: "education", title: "Education", visible: true, items: EDUCATION },
      { id: "s5", type: "skills", title: "Technical Skills", visible: true, items: skills },
      { id: "s6", type: "certifications", title: "Certifications", visible: true, items: CERTS },
    ],
  };
}

const T = {
  dev2col: { id: "software-developer", font: "inter", colors: { primary: "#4338ca", text: "#1f2937", muted: "#6b7280" } },
  modern: { id: "modern-ats", font: "inter", colors: { primary: "#3730a3", text: "#1f2937", muted: "#6b7280" } },
  shifter: { id: "career-shifter", font: "inter", colors: { primary: "#b45309", text: "#1f2937", muted: "#6b7280" } },
  corporate: { id: "corporate-pro", font: "georgia", colors: { primary: "#7f1d1d", text: "#1c1917", muted: "#57534e" } },
};

const PROJECT = (id, title, tech, description, bullets) => ({
  id, title, description, tech, link: "", bullets,
});

// ---------------------------------------------------------------------------
// 1) BACKEND DEVELOPER
// ---------------------------------------------------------------------------
const backend = doc({
  template: T.dev2col,
  headline: "Backend Developer | ASP.NET Core | REST APIs | SQL Server | AWS",
  summary:
    "Backend Developer with 3+ years building ASP.NET Core APIs, microservices, and SQL-backed enterprise applications. Skilled in C#, Entity Framework, REST API development, AWS EC2/S3, and performance optimization — improved critical API response times by 35% and reduced QA-reported production issues by 25%.",
  experienceBullets: [
    "Built and maintained ASP.NET Core microservices for core business workflows, focused on scalability, reliability, and maintainability.",
    "Optimized SQL Server queries and Entity Framework LINQ operations, cutting critical API response times by over 35%.",
    "Owned a project module end-to-end as the sole backend developer, delivering a production-ready service integrated into the main platform.",
    "Deployed and supported backend services on AWS EC2, with Amazon S3 for file storage and data handling.",
    "Implemented structured logging and stronger exception handling, reducing QA-reported production issues by 25%.",
    "Integrated and tested REST APIs with Postman/Swagger and wrote unit and integration tests to reduce regressions.",
  ],
  projectsItems: [
    PROJECT("p1", "Primera Pay Digital Payment Platform", "Backend Developer · RTBS Team · Sep 2022 – Jan 2026", "", [
      "Developed backend services for a US-based credit/debit card payment platform.",
      "Integrated third-party payment and service provider APIs for transaction processing.",
      "Built REST API endpoints used by both mobile and web applications.",
    ]),
    PROJECT("p2", "United Insights Work Request Management Platform", "Backend Developer · LegalSynq Team · Sep 2022 – Jan 2026", "", [
      "Built REST APIs for work request/order management across law firm, tenant, and partner portals.",
      "Implemented comments, file uploads, event history, user/role management, and access control.",
      "Developed database-driven insurance report generation with formatted PDF and Excel exports.",
    ]),
  ],
  skills: [
    skill("C# · .NET 6/7/8 · ASP.NET Core Web API · ASP.NET MVC · Entity Framework", "Languages & Frameworks"),
    skill("REST APIs · Microservices · Authentication/Authorization · Logging · Exception Handling", "Backend Development"),
    skill("SQL Server · MySQL · MongoDB · MariaDB", "Databases"),
    skill("AWS EC2 · Amazon S3 · Docker · Git/GitHub · Postman · Swagger · Jira · Snyk", "Cloud & Tools"),
    skill("OAuth 2.0 · OpenID Connect · JWT · RBAC", "Security"),
    skill("Node.js · TypeScript · Azure · Go", "Additional Exposure"),
  ],
});

// ---------------------------------------------------------------------------
// 2) FULL-STACK DEVELOPER
// ---------------------------------------------------------------------------
const fullstack = doc({
  template: T.modern,
  bodySize: 10,
  headline: "Full-Stack Developer | ASP.NET Core | TypeScript | REST APIs | SQL Server | AWS",
  summary:
    "Full-Stack Developer with 3+ years across the complete web stack — building the APIs, databases, and integrations that power web and mobile applications. Delivered REST endpoints consumed by web and mobile clients and refactored a mobile API layer to enable a client's move to a web-based service. Strong backend depth (C#, ASP.NET Core, SQL Server, AWS) with TypeScript/JavaScript tooling. Improved critical API response times by 35% and reduced production issues by 25%.",
  experienceBullets: [
    "Built and maintained REST API endpoints consumed by mobile and web applications, designing the request/response contracts used across client platforms.",
    "Refactored mobile application API logic to support a client's transition to a web-based service, keeping existing clients working through the migration.",
    "Developed ASP.NET Core microservices for core business workflows with a focus on scalability and reliability.",
    "Optimized SQL Server queries and Entity Framework LINQ operations, cutting critical API response times by over 35%.",
    "Deployed services on AWS EC2 with Amazon S3 storage, working across the stack from database to delivery.",
    "Wrote unit and integration tests and reviewed client-server edge cases to reduce regressions across sprints.",
  ],
  projectsItems: [
    PROJECT("p1", "Primera Pay Digital Payment Platform", "Backend Developer · RTBS Team · Sep 2022 – Jan 2026", "", [
      "Developed backend services for a US-based credit/debit card payment platform.",
      "Integrated third-party payment and service provider APIs for transaction processing.",
      "Built REST API endpoints used by both mobile and web applications.",
    ]),
    PROJECT("p2", "United Insights Work Request Management Platform", "Backend Developer · LegalSynq Team · Sep 2022 – Jan 2026", "", [
      "Built REST APIs for work request/order management across law firm, tenant, and partner portals.",
      "Implemented comments, file uploads, event history, user/role management, and access control.",
      "Developed database-driven insurance report generation with formatted PDF and Excel exports.",
    ]),
  ],
  skills: [
    skill("TypeScript · JavaScript · Node.js · REST API integration · JSON contracts", "Languages & Web"),
    skill("C# · ASP.NET Core Web API · .NET 6/7/8 · Microservices · Entity Framework", "Backend & APIs"),
    skill("SQL Server · MySQL · MongoDB", "Databases"),
    skill("AWS EC2 · Amazon S3 · Docker · Git/GitHub · Swagger/OpenAPI · Postman · Jira", "Cloud & Tools"),
    skill("OAuth 2.0 · OpenID Connect · JWT · RBAC", "Security"),
  ],
});

// ---------------------------------------------------------------------------
// 3) FRONTEND DEVELOPER (honest transition)
// ---------------------------------------------------------------------------
const frontend = doc({
  template: T.shifter,
  headline: "Frontend Developer | TypeScript | JavaScript | REST API Integration",
  summary:
    "Software developer transitioning into frontend with 3+ years building the APIs that frontends depend on. Strong TypeScript/JavaScript foundation with deep knowledge of REST integration, async data flows, authentication (JWT/OAuth 2.0), and the edge cases that make client-server communication reliable. Refactored a mobile application's API layer to enable a client's move to a web-based service. Reduced QA-reported production issues by 25% through careful error handling.",
  experienceBullets: [
    "Built and maintained REST APIs consumed by web and mobile applications, working from client requirements and real client-side edge cases (empty states, validation, error paths).",
    "Refactored mobile application API logic to support a client's transition to a web-based service, shaping the request/response contract the web client consumed.",
    "Cut critical API response times by over 35% through query optimization — the same performance mindset applied to data fetching and rendering on the client.",
    "Implemented structured logging and exception handling, reducing QA-reported production issues by 25% and improving user-visible reliability.",
    "Documented and tested REST APIs with Postman and Swagger/OpenAPI, keeping contracts clear for client teams.",
    "Worked closely with QA findings, production issues, and client feedback to ship polished, tested features.",
  ],
  projectsItems: [
    PROJECT("p1", "Primera Pay Digital Payment Platform", "Backend Developer · RTBS Team · Sep 2022 – Jan 2026", "", [
      "Built REST API endpoints used by both mobile and web applications.",
      "Refactored mobile app API logic to support the client's transition to a web-based service.",
      "Resolved backend issues from QA findings, production issues, and client requirements.",
    ]),
    PROJECT("p2", "United Insights Work Request Management Platform", "Backend Developer · LegalSynq Team · Sep 2022 – Jan 2026", "", [
      "Built REST APIs for work request/order management across law firm, tenant, and partner portals.",
      "Implemented comments, file uploads, event history, and user/role access control features.",
      "Developed database-driven report generation with formatted PDF and Excel exports.",
    ]),
  ],
  skills: [
    skill("TypeScript · JavaScript · Node.js · REST API integration · JSON contracts", "Web & Languages"),
    skill("Authentication (JWT/OAuth 2.0) · async data flows · error handling", "Web & Languages"),
    skill("C# / .NET · SQL & data handling · unit & integration testing", "Engineering Fundamentals"),
    skill("Git/GitHub · Docker · Postman / Swagger · Jira / Agile workflow", "Tools"),
  ],
});

// ---------------------------------------------------------------------------
// 4) DATA ENTRY SPECIALIST (honest pivot)
// ---------------------------------------------------------------------------
const dataentry = doc({
  template: T.corporate,
  bodySize: 10,
  headline: "Data Entry & Reporting Specialist | SQL | Business Reporting | Data Accuracy",
  summary:
    "Detail-oriented data professional with 3+ years handling enterprise business data in production systems. Produced database-driven business reports with formatted PDF output, built Excel and text-based data exports, and maintained accurate records — event histories, file uploads, and user/role data — across multiple business portals. Reduced quality issues by 25% and improved data retrieval speed by over 35% through SQL optimization.",
  experienceBullets: [
    "Produced database-driven business reports (insurance and work-order reporting) that retrieved stored data and exported formatted PDF documents.",
    "Built and maintained Excel and text-based data exports, ensuring consistent, accurate output formats for business users.",
    "Maintained accurate records handling — event history, file uploads, comments, and user/role data — across law firm, tenant, and partner portals.",
    "Optimized SQL Server data retrieval, improving report and data endpoint response times by over 35%.",
    "Implemented structured logging and exception handling, reducing QA-reported production issues by 25%.",
    "Followed structured documentation and task workflows (Jira) across sprints with careful attention to data accuracy and deadlines.",
  ],
  projectsItems: [
    PROJECT("p1", "Insurance & Work-Order Reporting — United Insights Platform", "Data & Reporting · Sep 2022 – Jan 2026", "", [
      "Database-driven insurance report generation with formatted PDF export of stored work-order/search values.",
      "Excel and text-based export functionality for work-order data used by business teams.",
      "Record tracking: comments, file uploads, event history, user/role management, access control.",
    ]),
    PROJECT("p2", "Payment Platform Data Handling — Primera Pay", "Data Handling · Sep 2022 – Jan 2026", "", [
      "Handled transaction data processing through third-party payment and provider API integrations.",
      "Maintained REST API endpoints used by mobile and web applications with consistent data contracts.",
      "Resolved data and API issues identified through QA findings and production feedback.",
    ]),
  ],
  skills: [
    skill("SQL Server · MySQL · database-driven reporting · PDF/Excel/text exports", "Data & Reporting"),
    skill("Data validation & accuracy checks · record & event-history tracking", "Data & Reporting"),
    skill("MS Excel · Jira · Git/GitHub · Postman", "Tools"),
    skill("Documentation · structured logging · confidential data handling (RBAC)", "Work Practices"),
  ],
});

// ---------------------------------------------------------------------------
// Save + export
// ---------------------------------------------------------------------------
const RESUMES = [
  { title: "Resume — Backend Developer — Armando Dazo Jr", role: "Backend Developer", file: "Armando_Dazo_Jr_Backend_Developer", doc: backend },
  { title: "Resume — Full-Stack Developer — Armando Dazo Jr", role: "Full-Stack Developer", file: "Armando_Dazo_Jr_FullStack_Developer", doc: fullstack },
  { title: "Resume — Frontend Developer — Armando Dazo Jr", role: "Frontend Developer", file: "Armando_Dazo_Jr_Frontend_Developer", doc: frontend },
  { title: "Resume — Data Entry Specialist — Armando Dazo Jr", role: "Data Entry Specialist", file: "Armando_Dazo_Jr_Data_Entry_Specialist", doc: dataentry },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const existing = (await (await fetch(`${BASE}/api/resumes`, { headers: H })).json()).resumes ?? [];
  for (const r of RESUMES) {
    const found = existing.find((x) => x.title === r.title);
    let id;
    if (found) {
      id = found.id;
    } else {
      const created = await (await fetch(`${BASE}/api/resumes`, {
        method: "POST",
        headers: H,
        body: JSON.stringify({ title: r.title, targetRole: r.role }),
      })).json();
      if (!created.resume) { console.log("CREATE FAILED", r.title, JSON.stringify(created).slice(0, 200)); continue; }
      id = created.resume.id;
    }
    const patched = await (await fetch(`${BASE}/api/resumes/${id}`, {
      method: "PATCH",
      headers: H,
      body: JSON.stringify({ document: r.doc, targetRole: r.role }),
    })).json();
    if (!patched.resume) { console.log("PATCH FAILED", r.title, JSON.stringify(patched).slice(0, 300)); continue; }

    for (const fmt of ["pdf", "docx", "txt"]) {
      const res = await fetch(`${BASE}/api/resumes/${id}/export?format=${fmt}&name=${r.file}`, { headers: H });
      const buf = Buffer.from(await res.arrayBuffer());
      try {
        fs.writeFileSync(path.join(OUT, `${r.file}.${fmt === "docx" ? "docx" : fmt}`), buf);
      } catch (e) {
        console.log(`  WARN: could not write ${r.file}.${fmt} (file open in a viewer?) — ${e.code ?? e.message}`);
      }
    }
    console.log(`OK  ${r.title}  (id ${id})`);
  }
  console.log("DONE");
})();
