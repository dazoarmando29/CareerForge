# CareerForge AI — Project Specification

> This document is the authoritative product specification. It is derived from the
> original brief and kept in the repository so every contributor (human or AI agent)
> works from the same requirements. Section numbers match the original brief.

## 1. Objective

CareerForge AI is a personal, AI-powered career development and job-readiness
platform for a user in the Philippines who has been unemployed for approximately one
year and wants to enter the IT industry. It must be an **interconnected career
development ecosystem**, not a resume generator or static dashboard:

- Identify resume weaknesses; create professional ATS-friendly resumes.
- Discover suitable opportunities based on actual abilities.
- Identify technical and communication skill gaps.
- Research employers and prepare company-specific interviews.
- Improve English communication; practice technical exams and coding challenges.
- Build confidence answering interview questions; track job applications.
- Develop a realistic job-readiness plan; build qualifying projects.

**Ground rules**

- Never fabricate employment, certifications, skills, achievements, or numbers.
  Ask the user for real evidence instead.
- Readiness scores are transparent, explainable estimates, never employment guarantees.
- No nonfunctional buttons. Clearly label anything that needs internet, an API key,
  or additional configuration.
- Privacy-first: local data by default, consent before external AI calls, no
  secrets in the frontend bundle.

## 2. Technology Stack

- Next.js (App Router) + TypeScript, React, Tailwind CSS, shadcn/ui-style components,
  Lucide icons, Recharts.
- SQLite + Drizzle ORM for local development; PostgreSQL-ready schema conventions.
- Zod validation, React Hook Form.
- Parsing: PDF (`pdf-parse`), DOCX (`mammoth`), TXT/RTF (internal extractor).
- Export: server-side PDF (`pdfkit`, selectable text), DOCX (`docx`), TXT, JSON, print.
- Playwright for end-to-end tests, Vitest for unit tests.
- AI provider abstraction: OpenAI, Google Gemini, Anthropic Claude, OpenRouter,
  Ollama. No hardcoded keys; `.env.example` + secure settings page; credentials
  server-side only. Prioritize free/affordable options; runs locally on Windows.

## 3. Onboarding & Personal Career Assessment

Optional guided onboarding (skippable, resumable) collecting education, degree,
graduation date, work/internship experience, technical + soft skills, certifications,
projects, employment history, employment status and gap duration, preferred roles/
industries/salary/arrangement/location, English confidence, study hours/day, portfolio
and GitHub links. Produces a career profile with: estimated job readiness, recommended
roles, strengths, improvement areas, technical knowledge gaps, resume weaknesses,
interview priorities, recommended career paths, personalized daily action plan.
Never assume qualifications not provided.

## 4. Main Career Dashboard

Actionable dashboard: overall readiness indicator, resume quality assessment,
technical skills assessment, interview performance, communication progress,
applications submitted, upcoming interviews, pending follow-ups, completed learning
activities, weekly progress, daily tasks, application conversion rates, recently
researched companies, active roadmap, areas needing immediate attention. Prominent
**"What should I do today?"** section sized to the user's weaknesses and available
time. Scores transparent and explainable.

## 5. AI Resume Import & Analyzer

Upload PDF, DOCX, DOC (where supported), TXT, RTF, PNG/JPG (optional OCR), or paste
text. Extract contact info, summary/objective, education, employment, internships,
technical/soft skills, projects, achievements, certifications, references, portfolio
links. Show original extracted content beside the editable structured resume so
parsing mistakes can be corrected. Analysis covers ATS compatibility, formatting and
readability, grammar/spelling, tone, length, keyword relevance, weak descriptions,
unnecessary info, repetition, missing qualifications, missing measurable achievements,
date inconsistencies, buzzwords, clarity of technical skills, suitability for
entry-level IT, and alignment with a selected job description. Category scores,
explanations, highlighted issues, actionable recommendations; severity levels
(critical / recommended / optional); before-and-after examples. Never fabricate.

## 6. Interactive Resume Builder

Desktop: left = editable sections, center = live preview, right = AI suggestions and
analysis. Mobile: accessible tabs/collapsible panels. Manual editing of all text;
add/remove/rename/rearrange (drag-and-drop) sections; hide optional sections;
typography, font size, margins, line spacing, colors, page size (A4/US Letter);
optional photo; custom sections; duplicate resumes; multiple versions; undo/redo;
version restore; autosave. AI tools (improve summary, rewrite bullets, shorten, fix
grammar, simplify technical text, strengthen action verbs, tailor to a position,
convert project descriptions to bullets, improve readability) — all changes previewed
and approved before replacing content.

## 7. Template Library

At least 12 genuinely distinct functional templates: Classic ATS-Friendly, Modern
ATS-Friendly, Entry-Level IT Professional, Software Developer, IT Support Specialist,
Data Analyst, Software QA Engineer, Fresh Graduate, Minimalist Professional, Corporate
Professional, Career Shifter, Experienced Technology Professional. Single- and
two-column designs; ATS-suitability labels; live previews with real data; switching
templates never loses content. Suitable for Philippine corporate, IT, BPO/tech
services, startups, international and remote applications. Default is a clean
single-column ATS template. Photos optional and disabled by default for ATS and
international use. Never require religion, marital status, government IDs, or date of
birth. A4 and US Letter supported.

## 8. Export & Download

PDF (selectable text), DOCX (preserve template formatting where possible), plain text,
JSON backup/import, print-friendly mode. Correct page breaks, typography, margins; no
clipped/overlapping/missing content, no blank pages, no watermark or ads. Customizable
filenames (`FullName_Company_Position_Resume.pdf`). Export validation warns about
layout problems before downloading.

## 9. Job Description Analyzer & Resume Matching

Input via URL, pasted text, upload, or company + title. Extract title, company,
responsibilities, required/preferred skills, experience, education, certifications,
work arrangement, location, salary when published. Compare to profile and selected
resume: compatibility estimate, matched/missing qualifications, missing keywords,
transferable skills, knowledge gaps, negotiable requirements, possible disqualifiers,
resume modifications, topics to study. Requirement states: demonstrated, self-reported,
partially matched, missing, unknown. Missing preferred qualifications do not mean
"don't apply". Tailored resume generation never modifies the master resume.

## 10. Company Research Center

Input company name, website, careers page, LinkedIn URL, or job posting URL. Real web
research through a configurable search provider (Tavily/Brave/other). Collect
overview, products/services, industry, size, PH office locations, mission/values,
recent developments, documented tech stack, open roles, reported recruitment process,
reported interview experiences, assessment formats, published salary info, culture,
remote/hybrid policy. Prioritize official and reputable sources. Every result carries
source URL, title, publication date when available, research date, confidence, and a
clear verified-fact vs AI-estimate distinction. Interview questions labeled
"publicly reported" or "AI-generated practice". Never invent salary, policy,
experience, or hiring requirements. Manual text-paste fallback when sites block
access. Reports savable and refreshable.

## 11. Interview Preparation Center

Personalized prep from company research, job description, resume, career profile,
skill gaps, employment history, prior performance. Interview types: HR, recruiter
screening, behavioral, situational, technical, hiring manager, panel, final, culture
fit, salary negotiation. Core question bank includes self-introduction, why hire you,
why this company, strengths/weaknesses, the one-year employment gap, gap activities,
why IT, contributions, challenging project, deadlines/pressure, feedback. Role- and
company-specific follow-ups. Per question: why it's asked, what's evaluated, answer
structure, common mistakes, personalized improvements, example answer built **only
from the user's real background**. STAR methodology; natural answers over scripts.

## 12. Mock Interview Simulator

One question at a time; ideal answer hidden until the user attempts. Text and voice
modes (speech-to-text/text-to-speech where supported), optional timer, configurable
difficulty, company-specific mode, coaching mode, strict simulation mode. Interviewer
asks follow-ups, challenges vagueness, requests examples, spots contradictions, seeks
clarification, adapts difficulty, keeps context. Post-interview assessment: relevance,
clarity, grammar, professionalism, structure, technical accuracy, specificity,
communication effectiveness; optional voice metrics (pace, filler words, pauses,
duration, repeated phrases). Never infer personality, intelligence, emotion, or
employability from face, accent, or voice. Generate strongest/weakest answers,
improved examples, study topics, priority questions, historical comparison. Transcripts
saved and deletable; no voice recordings kept by default.

## 13. Technical Skills Assessment Center

Tracks: IT Support (hardware, OS, Windows troubleshooting, networking, TCP/IP, DNS,
DHCP, Active Directory fundamentals, help-desk scenarios, ticket management, security
awareness); Software Development (fundamentals, OOP, DSA, HTML/CSS, JavaScript,
TypeScript, Python, Java, C#, APIs, Git/GitHub, databases, debugging); Software QA
(manual testing, SDLC, STLC, test cases, bug reporting, regression, smoke, API
testing, SQL, Agile/Scrum, automation fundamentals); Data Analysis (Excel, SQL, Python,
data cleaning, visualization, statistics, analytical thinking, BI, Power BI, data
interpretation); Networking & Cybersecurity (OSI, protocols, IP addressing, subnetting,
firewalls, authentication, security fundamentals, defensive practices); General IT
Aptitude (logical reasoning, problem-solving, math, analytical reasoning, English
comprehension, attention to detail). Question types: multiple choice, written
explanations, practical scenarios, debugging, coding, SQL; timed exams; difficulty
progression. Explanations after submission. Objective keys/deterministic tests preferred
over AI grading. Wrong answers feed a personalized revision bank.

## 14. Coding & SQL Playground

Editor with syntax highlighting, challenges, sample tests, expected output, error
explanations, progressive hints, solution review, difficulty levels, completion
history. SQL exercises on sandboxed sample databases (sales, customers, employees,
inventory, job applications). Never execute user code on the application server:
isolated browser execution or properly sandboxed environments with memory/time limits,
restricted permissions, no unnecessary network.

## 15. Personalized AI Career Mentor

Persistent mentor with access to authorized context (resume, target roles, interview
and assessment results, learning progress, applications, self-reported strengths/
weaknesses, study hours). Answers concrete questions (ready to apply? study today?
which IT career? why is my resume failing? improve this answer? prepare for this
interview? which projects? explain the gap? prioritize this week?). Supportive but
direct and realistic; evidence-based; never generic motivation when action is
possible; never guarantees employment.

## 16. Career Path Recommendation Engine

Roles: IT Support Specialist, Technical Support Representative, Help Desk Analyst,
Junior Software Developer, Junior Web Developer, Frontend/Backend Developer, Software
QA Tester, QA Analyst, Data Analyst, Business Analyst, Application Support Analyst,
Network Support Specialist, Systems Administrator, Junior Cybersecurity Analyst, IT
Project Coordinator, Technical Operations Associate. Per role: compatibility estimate,
relevant skills, missing skills, entry-level requirements, learning roadmap, portfolio
project examples, publicly sourced salary info when available, estimated preparation
effort with stated assumptions. Side-by-side comparison; never restrict to one path.

## 17. Personalized Learning Roadmap

Structured plans: 7-day interview prep, 14-day intensive, 30-day readiness, 60-day
skill improvement, 90-day career development, custom. Activities carry objective,
explanation, free resources, practical exercise, knowledge check, estimated duration,
completion status. Active recall, spaced repetition, practical assessment. Skip what's
already mastered. Auto-update from performance; near-term interviews get priority.

## 18. Employment Gap Preparation

Explain the gap professionally; identify meaningful gap activities; present independent
learning appropriately; describe personal/academic projects; rebuild confidence; prepare
for hard recruiter questions; identify transferable skills; realistic return-to-work
plan. **Never advise lying about dates, inventing freelance work, or claiming false
experience.** Truthful answer variants: short recruiter answer, corporate answer,
detailed interview answer, natural conversational answer, with practice until fluent.

## 19. English & Communication Coach

For Philippine applicants targeting local and international employers: professional
English, interview introductions, workplace communication, technical explanations,
email writing, grammar, vocabulary, answer organization, conversational English,
explaining complex concepts simply. Explanations in English, Filipino, or Taglish.
Mock interviews support English-only practice. Corrections preserve natural speaking
style; focus on clarity and professionalism, never accent elimination.

## 20. Job Application Tracker

Table and Kanban views. Statuses: Interested, Preparing Application, Applied, Recruiter
Screening, Assessment Scheduled, Technical Interview, Final Interview, Waiting for
Response, Offer Received, Rejected, Withdrawn. Fields: company, title, posting URL,
application date, contact person/email, resume version submitted, cover letter, salary
range, work arrangement, status, interview schedule, follow-up date, notes, interview
feedback, rejection reason. Search, filters, custom status labels, calendar view,
follow-up reminders, interview countdown, duplicate detection, CSV export, history,
archive. Analytics locate drop-off (e.g., no interviews → review targeting; interviews
without offers → review performance) as **possible explanations, not conclusions**.

## 21. Job Discovery

Philippine and remote IT opportunities via permitted public sources (JobStreet, Indeed
PH, Kalibrr, LinkedIn Jobs, PhilJobNet, company career pages). Filters: entry-level,
fresh graduate, limited experience, career-shifter friendly, remote/hybrid/on-site,
location, salary, technical requirements. Highlight profile matches. Respect ToS,
robots.txt, access restrictions; never bypass auth/CAPTCHA/anti-bot. Fallback:
legitimate external search links + manual import. Posting safety checker flags
warning signs (payment requests, unrealistic pay, unverified domains, unnecessary
sensitive data) without declaring fraud without evidence.

## 22. Portfolio & Project Builder

Role-appropriate projects (help-desk ticketing system, inventory app, sales analytics
dashboard, expense tracker, website testing portfolio, API testing project, SQL
analysis, full-stack app, network documentation). Per project: objective, skills,
requirements, stack, step-by-step plan, difficulty, milestones, testing requirements,
README outline, resume bullets, interview questions. Track links, screenshots,
descriptions, progress. Optional portfolio website generator from real completed
projects. Never present unfinished or AI-generated work as independent professional
experience.

## 23. Career Document Generator

Cover letters, application emails, recruiter outreach, LinkedIn connection messages,
confirmation/thank-you/follow-up/salary-negotiation emails, professional introductions,
LinkedIn About sections, bios, character-reference requests. Customizable, based on
real information. Never auto-send emails or submit applications without explicit
approval.

## 24. Salary & Negotiation Assistant

Philippine peso focus, other currencies supported. Publicly reported ranges, entry-level
estimates, monthly vs annual, gross vs estimated take-home, benefits comparison,
remote vs on-site costs (transport, internet, equipment), offer comparison, negotiation
practice. Tax and statutory contribution figures use current verified government
information or are clearly marked estimates with effective dates. Never present
outdated/unverified figures as current facts.

## 25. Interview Day Preparation

Auto-compiled brief: company overview, JD summary, resume version submitted, key
technical topics, likely questions, practiced answers, questions to ask, gap response,
salary expectation response, time/location, required documents. Customizable checklist
(camera/mic, software, attire, resume copies, portfolio, research, schedule, travel).
Emergency 15-minute review mode.

## 26. Answer Bank & Flashcards

Save interview questions, personal answers, improved answers, technical explanations,
STAR stories, project descriptions, coding questions, questions for employers.
Spaced-repetition flashcards with states: Difficult, Needs Practice, Familiar,
Mastered. Weak topics auto-prioritized. Search, categories, bookmarks, random practice.

## 27. Quality of Life

Autosave, dark/light mode, responsive layouts, keyboard shortcuts, global search,
command palette, undo/redo, version history, backup/restore, local storage,
customizable dashboard, optional ICS export, interview/study reminders, draft recovery,
offline access to saved resumes/study materials, data import/export, configurable AI
model, API usage monitoring, optional spending limits, cached research, graceful API
failure handling, loading/skeleton/empty states, clear validation and error recovery,
accessible keyboard navigation, screen-reader support, reduced-motion support.

## 28. UI/UX Direction

Modern, minimalist, clean, productivity-focused SaaS. Off-white/neutral light
backgrounds, navy/slate text, blue/indigo primary accent, green completed, amber
warnings, red critical, subtle borders, consistent spacing, Inter typography, subtle
transitions. Avoid excessive gradients/animations, big heroes, decorative
illustrations, oversized cards, cluttered dashboards, generic AI landing aesthetics,
excessive rounded containers. Sidebar: Overview, My Profile, Resume Studio, Resume
Analysis, Job Matching, Company Research, Interview Coach, Technical Assessments,
Coding Playground, Learning Roadmap, AI Career Mentor, Job Tracker, Job Discovery,
Portfolio, Answer Bank, Documents, Salary Assistant, Progress Analytics, Settings —
grouped into collapsible categories. Function over promotion.

## 29. Privacy & Security

Local data by default; consent before external AI transmission with a plain-language
explanation of what is sent; optional contact-info redaction; protected uploads with
type/size validation and sanitization; prompt-injection defenses (external content is
untrusted data); SSRF protection for user-provided URLs; protected API keys; no
sensitive content in logs; rate limiting; complete deletion; data export; no voice
recordings retained by default; access controls for multi-user deployments. The user
controls all personal data.

## 30. AI System Requirements

Reusable services with structured outputs and schema validation, separated by
responsibility: resume analysis, resume rewriting, career recommendations, company
research synthesis, interview simulation, interview feedback, technical question
generation, technical answer explanations, learning roadmap generation, document
generation, job matching. Structured JSON with validation; timeouts; retries with
backoff; error handling; model configuration; context management; token usage and cost
monitoring; caching; provider fallback. Never silently fabricate results on failure.
Editor, tracker, answer bank, and saved learning materials work without AI. Clearly
labeled demonstration mode using sample data only.

## 31. Database

Relational schema with: UserProfile, CareerGoal, Skill, SkillAssessment, Resume,
ResumeVersion, ResumeTemplate, ResumeAnalysis, Company, CompanyResearch, ResearchSource,
JobPosting, JobMatch, JobApplication, Interview, InterviewSession, InterviewQuestion,
InterviewAnswer, InterviewFeedback, TechnicalAssessment, AssessmentQuestion,
AssessmentAttempt, CodingChallenge, CodingSubmission, LearningRoadmap, LearningTask,
Flashcard, PortfolioProject, GeneratedDocument, Reminder, AIUsageRecord, UserSettings.
Relationships, timestamps, indexes, validation rules, deletion behavior; migrations;
clearly labeled development seed data.

## 32. Development Phases

- **Phase 1 — Core Application & Resume Studio:** setup, database, layout, profile,
  resume import, editor, initial templates, PDF/DOCX export, AI provider configuration,
  resume analysis, job application tracker. Functional end-to-end experience.
- **Phase 2 — Interview Preparation:** JD analyzer, company research, personalized
  interview questions, text mock interviews, scoring/feedback, employment gap
  preparation, answer bank.
- **Phase 3 — Technical Development:** assessments, skill gap analysis, coding
  playground, SQL exercises, career recommendations, learning roadmap, spaced repetition.
- **Phase 4 — Career Productivity:** job discovery, portfolio builder, document
  generator, salary assistant, interview day prep, application analytics, mentor.
- **Phase 5 — QA & Enhancements:** voice interviews, accessibility, performance,
  more templates, offline, backup/restore, security review, e2e tests, documentation.

Every phase leaves the application working.

## 33. Testing & Quality

Automated tests for: resume parsing, persistence, template switching, export, pagination,
application CRUD, research error handling, AI response validation, interview persistence,
assessment scoring, learning progress, deletion, backup/restore, mobile responsiveness,
invalid uploads, missing API keys, rate limits, network failures. Lint, typecheck,
production build; fix errors before completing a phase; manually inspect key interfaces
and generated documents. Never report tests as passing unless executed successfully.

## 34. Documentation & Workflow

Before implementation: inspect the project, identify dependencies/architecture, write
the implementation plan, define the schema, identify AI/external API needs, identify
security risks, set milestones and acceptance criteria. Maintain README.md, AGENTS.md,
PROJECT_SPEC.md, ROADMAP.md, PROGRESS.md, ARCHITECTURE.md, TESTING.md, .env.example.
README covers Windows install, required software, dependencies, database init, env
setup, AI provider + local model configuration, running, testing, production build,
backup/restore, troubleshooting. Update PROGRESS.md per milestone; document incomplete
features and limitations honestly. Make reasonable engineering decisions without
repeated approval requests; obtain approval before destructive actions, external data
transfers beyond the agreed design, or costs.

## 35. Final Acceptance Workflow

Upload old resume → review/correct extraction → identify weaknesses → manually edit →
select template → download clean PDF/DOCX → import real job description → compare
qualifications → research company → generate interview questions → practice mock
interview → receive feedback → complete technical assessments → receive improvement
roadmap → prepare tailored resume and cover letter → track application → prepare for
interviews → record outcomes → keep improving from real results. Long-term companion;
measurable improvements over dashboards; never stop at a skeleton.
