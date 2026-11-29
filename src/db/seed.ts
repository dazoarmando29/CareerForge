/**
 * Development seed — ALL data created here is clearly labeled DEMO data.
 * Run with `npm run db:seed`. Safe to run multiple times (it skips when a
 * profile already exists unless SEED_FORCE=1).
 */
import { db } from "./index";
import {
  jobApplication,
  resume,
  resumeAnalysis,
  resumeTemplate,
  resumeVersion,
  userSettings,
  userProfile,
} from "./schema";
import { analyzeResume } from "@/lib/resume/analyze";
import { RESUME_TEMPLATES } from "@/lib/resume/templates";
import { emptySection, parseResumeDocument, type ResumeDocument } from "@/types/resume";

const DEMO_TAG = "[DEMO DATA]";

async function main() {
  const [existing] = await db.select().from(userProfile).limit(1);
  if (existing && process.env.SEED_FORCE !== "1") {
    console.log("Seed skipped: a user profile already exists (set SEED_FORCE=1 to add demo data anyway).");
    return;
  }

  console.log("Seeding clearly-labeled DEMO data...");

  // Template catalog
  for (const t of RESUME_TEMPLATES) {
    await db
      .insert(resumeTemplate)
      .values({
        key: t.id,
        name: t.name,
        description: t.description,
        category: t.category,
        columns: t.columns,
        atsFriendly: t.atsFriendly,
        builtin: true,
      })
      .onConflictDoNothing();
  }

  // Settings
  await db.insert(userSettings).values({ theme: "light", language: "en" });

  // Demo profile
  await db.insert(userProfile).values({
    fullName: `${DEMO_TAG} Juan Dela Cruz`,
    email: "juan.demo@example.com",
    phone: "+63 917 000 0000",
    location: "Quezon City, Philippines",
    educationLevel: "Bachelor of Science in Information Technology",
    courseDegree: "BS Information Technology",
    graduationDate: "2024-06",
    workExperienceYears: 0,
    employmentStatus: "unemployed",
    employmentGapMonths: 12,
    technicalSkills: JSON.stringify([
      "HTML/CSS", "JavaScript basics", "Python basics", "MySQL",
      "Windows troubleshooting", "Microsoft Excel", "Git/GitHub",
    ]),
    softSkills: JSON.stringify(["Communication", "Teamwork", "Time management"]),
    certifications: JSON.stringify(["Google IT Support Professional Certificate (Coursera)"]),
    personalProjects: JSON.stringify(["Personal portfolio website", "Inventory system capstone (school project)"]),
    preferredRoles: JSON.stringify(["IT Support Specialist", "Junior Web Developer", "Software QA Tester"]),
    preferredIndustries: JSON.stringify(["IT services", "BPO / tech services"]),
    expectedSalaryMin: 18000,
    expectedSalaryMax: 25000,
    workArrangement: "hybrid",
    preferredLocation: "Metro Manila",
    englishConfidence: 3,
    studyHoursPerDay: 3,
    professionalSummary: `${DEMO_TAG} Motivated IT graduate with hands-on project experience from academic work and self-study, seeking an entry-level IT role.`,
    onboardedAt: Date.now(),
  });

  // Demo resume
  const doc: ResumeDocument = parseResumeDocument({
    contact: {
      fullName: `${DEMO_TAG} Juan Dela Cruz`,
      headline: "Aspiring IT Support Specialist",
      email: "juan.demo@example.com",
      phone: "+63 917 000 0000",
      location: "Quezon City, Philippines",
      links: [{ id: "lnk1", label: "GitHub", url: "https://github.com/juandemo" }],
    },
    meta: { templateId: "classic-ats" },
    sections: [
      {
        ...emptySection("summary", "Professional Summary"),
        text: `${DEMO_TAG} Motivated BS Information Technology graduate with hands-on project experience building an inventory system capstone and a personal portfolio website. Seeking an entry-level IT support or junior web developer role.`,
      },
      {
        ...emptySection("experience", "Work Experience"),
        items: [
          {
            id: "exp1",
            role: "IT Intern (Academic Requirement)",
            company: "Demo Company (sample entry)",
            location: "Manila",
            startDate: "2023-01",
            endDate: "2023-04",
            current: false,
            bullets: [
              "Assisted in troubleshooting Windows workstation issues for a 20-person office",
              "Documented common help desk solutions in a shared knowledge base",
              "Responsible for monitoring network uptime during office hours",
            ],
          },
        ],
      },
      {
        ...emptySection("education", "Education"),
        items: [
          {
            id: "edu1",
            degree: "BS Information Technology",
            school: "Demo University (sample entry)",
            location: "Quezon City",
            startDate: "2020",
            endDate: "2024",
            details: ["Capstone: Inventory management system with reporting module"],
          },
        ],
      },
      {
        ...emptySection("skills", "Technical Skills"),
        items: [
          { id: "s1", name: "HTML/CSS", level: "Intermediate", category: "Web" },
          { id: "s2", name: "JavaScript", level: "Basic", category: "Web" },
          { id: "s3", name: "Python", level: "Basic", category: "Programming" },
          { id: "s4", name: "MySQL", level: "Intermediate", category: "Databases" },
          { id: "s5", name: "Windows Troubleshooting", level: "Intermediate", category: "IT Support" },
          { id: "s6", name: "Git/GitHub", level: "Basic", category: "Tools" },
        ],
      },
      {
        ...emptySection("projects", "Projects"),
        items: [
          {
            id: "prj1",
            title: "Inventory Management System (Capstone)",
            description: "Web-based inventory system with stock reports.",
            tech: "PHP, MySQL, Bootstrap",
            link: "",
            bullets: [
              "Built CRUD modules for products, suppliers, and stock movements",
              "Wrote SQL queries for monthly stock reports",
            ],
          },
        ],
      },
    ],
  });

  const now = Date.now();
  const [resumeRow] = await db
    .insert(resume)
    .values({
      title: `${DEMO_TAG} Master Resume`,
      targetRole: "IT Support Specialist",
      document: JSON.stringify(doc),
      isPrimary: true,
      importedFrom: "seed",
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await db.insert(resumeVersion).values({
    resumeId: resumeRow.id,
    label: "Seed snapshot",
    document: JSON.stringify(doc),
    createdAt: now,
  });

  // Deterministic analysis for the demo resume
  const report = analyzeResume(doc);
  await db.insert(resumeAnalysis).values({
    resumeId: resumeRow.id,
    engine: report.engine,
    overallScore: report.overallScore,
    categories: JSON.stringify(report.categories),
    issues: JSON.stringify(report.issues),
    createdAt: now,
  });

  // Demo applications
  await db.insert(jobApplication).values([
    {
      companyName: `${DEMO_TAG} Acme BPO Services`,
      jobTitle: "IT Support Specialist",
      status: "Applied",
      appliedAt: now - 7 * 86_400_000,
      followUpAt: now + 2 * 86_400_000,
      workArrangement: "On-site",
      salaryRange: "PHP 18,000 - 22,000 / month",
      resumeVersionLabel: "Seed snapshot",
    },
    {
      companyName: `${DEMO_TAG} Sample Tech Startup`,
      jobTitle: "Junior Web Developer",
      status: "Interested",
      workArrangement: "Hybrid",
      postingUrl: "https://example.com/jobs/demo",
    },
    {
      companyName: `${DEMO_TAG} Demo QA Solutions`,
      jobTitle: "Software QA Tester (Trainee)",
      status: "Technical Interview",
      appliedAt: now - 14 * 86_400_000,
      interviewAt: now + 3 * 86_400_000,
      workArrangement: "Remote",
    },
  ]);

  console.log("Demo data seeded. Every demo record is prefixed with [DEMO DATA].");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
