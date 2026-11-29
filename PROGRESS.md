# CareerForge AI — Progress Log

> Updated after every milestone. Honest record of what is implemented, verified, and
> still missing. Feature claims here are backed by code in this repository and tests
> that were actually executed.

## Status summary (2026-11-29)

| Phase | Status |
|---|---|
| Phase 1 — Core Application & Resume Studio | **Complete — verified** |
| Phase 2 — Interview Preparation | **Complete — verified** |
| Phase 3 — Technical Development | **Complete — verified** |
| Phase 4 — Career Productivity | **Complete — verified** |
| Phase 5 — QA & Enhancements | **Complete — verified** (see milestone log) |

---

## Milestone log

### 2026-11-29 — Project planning complete
- Inspected workspace: no existing CareerForge code; created `careerforge-ai/`.
- Wrote PROJECT_SPEC.md, ARCHITECTURE.md, ROADMAP.md, TESTING.md, AGENTS.md, README.md.
- Scaffolded Next.js 14.2 (patched release 14.2.35), TypeScript, Tailwind, Drizzle ORM
  (SQLite), Vitest, Playwright.
- Wrote `.env.example` with all supported AI providers; no keys hardcoded anywhere.

### 2026-11-29 — Phase 1 complete: Core Application & Resume Studio ✅

**Implemented:**
- **Database** — full relational schema covering all 31 spec entities (`src/db/schema.ts`),
  generated migrations (`drizzle/0000_init.sql`), auto-migration on first run, clearly
  labeled demo seed (`[DEMO DATA]` prefixes), destructive `db:reset` helper.
- **App shell** — collapsible grouped sidebar (19 nav destinations with honest phase
  badges), mobile drawer, dark/light mode, sticky header, reduced-motion support,
  keyboard focus rings, print CSS.
- **Onboarding** — optional 5-step wizard (skippable per step / skip-all), saves to
  profile; "complete later" from My Profile.
- **Profile** — full spec §3 field set with chip-style array editors, validation,
  save feedback.
- **Resume import** — PDF/DOCX/TXT/RTF upload (10 MB cap, extension + magic-byte
  validation) and pasted text; heuristic structuring into a draft document; original
  extracted text kept beside the editor for correction; unassigned lines surfaced.
- **Resume editor** — contact block; add/remove/rename/hide sections; drag-and-drop +
  button reordering; custom sections; per-type item editors (experience, education,
  skills, projects, certifications, custom) with bullet editing; typography, font size,
  heading size, line spacing, colors, page size (A4/Letter), margins; optional photo
  (template-gated, off by default); undo/redo; debounced autosave with save-state
  indicator; version snapshots with restore (pre-restore snapshot first).
- **Templates** — 12 distinct designs (single/two-column, header band, 6 heading styles),
  ATS badges + honest parseability notes, suitable-for chips; switching applies design
  only — content preserved (unit-tested).
- **Export** — server-side PDF (pdfkit, selectable text verified), DOCX (docx pkg),
  TXT, JSON backup/import, print-friendly mode; filename builder
  (`FullName_Company_Position_Resume.pdf`); pre-flight validation warnings.
- **Resume analyzer** — deterministic offline engine: 7+ scored categories with
  explanations, severity-classified issues (critical/recommended/optional), before/after
  examples built from the user's own text only, buzzword/repetition/weak-opener
  detection, sensitive-info detection, measurable-achievement checks; optional AI
  enrichment (clearly labeled) with graceful failure; job-description keyword alignment
  with matched/missing chips.
- **AI provider layer** — OpenAI/Gemini/Claude/OpenRouter/Ollama adapters behind one
  interface; timeouts, retries with backoff, Zod response validation, budget guard,
  usage records, cache, provider fallback, contact redaction, prompt-injection
  wrapping, consent gate. Editor AI tools (summary improve, bullet rewrite) preview
  every change and require explicit approval. Settings page shows provider status
  without secrets.
- **Job tracker** — full CRUD + table & Kanban views, status moves, search/filters,
  archive, duplicate detection with non-blocking warning, follow-up overdue + interview
  countdown chips, CSV export (Excel-friendly BOM), pipeline funnel + drop-off insights
  framed as possible explanations.
- **Dashboard** — readiness indicator (5 weighted evidence-based components, transparent
  rubric, "needs evidence" states, disclaimer), "What should I do today?" tasks sized to
  study time, resume/applications stats, upcoming interviews, follow-ups, funnel.
- **Settings** — AI configuration guidance (free options first), privacy (consent,
  redaction), budget, language, full data export/import/delete with typed confirmation.
- **Planned feature pages** — honest "Planned — Phase N" pages with roadmap content;
  no fake controls.

**Verification actually executed (2026-11-29):**
- `npm run typecheck` — clean (0 errors).
- `npm run lint` — passes (3 non-blocking warnings: 2 × `<img>` in preview/photo,
  1 × exhaustive-deps suggestion).
- `npm test` (Vitest) — **134/134 unit tests pass** across 7 suites (parsing, analyzer,
  templates, export validation, tracker domain, readiness scoring, AI safety).
- `npm run test:e2e` (Playwright, Chromium) — **6/6 smoke tests pass** (acceptance spine:
  dashboard → paste import → template switch preserves content → PDF export download →
  job application creation → planned-page honesty).
- `npm run build` — production build succeeds (31 pages) and `npm start` serves the app;
  API smoke-tested against the production build.
- Manual/API end-to-end: PDF + pasted-text import extract contact/sections correctly,
  analyzer returns category scores + keyword coverage, PDF/DOCX/TXT/JSON exports return
  correct content types and filenames, PDF text verified selectable
  (`scripts/check-pdf-render.ts`).

**Bugs found by testing and fixed before completion:**
1. **Privacy leak** — contact redaction left profile-link path segments
   (`linkedin.com/in/<user>`) in text sent to AI providers. Fixed + regression test.
2. **pdf.js buffer corruption** — PDF imports failed ("bad XRef entry") when exports and
   imports interleaved; root cause: pdf.js ignores `Buffer.byteOffset` on pooled
   buffers, and pdfkit/pdf.js interfered in-process. Fixed by isolating PDF parsing in a
   child process (`scripts/extract-pdf.cjs`) and normalizing buffers; regression-tested
   via repeated interleaved import/export.
3. Readiness priorities sorted by the wrong comparator (neediest component last). Fixed.
4. RTF import leaked font-table/picture group contents into resume text. Fixed.
5. Funnel counts included archived applications while percentages didn't. Fixed.

**Known limitations (honest list):**
- Image (PNG/JPG) OCR import and legacy binary `.doc` parsing: **not implemented**
  (Phase 5). The UI states this instead of silently failing.
- AI rewrite tools require a configured provider + consent; without them the panel
  explains setup and everything else works offline.
- DOCX export preserves structure/fonts/colors but renders two-column templates as a
  borderless layout table (documented approximation of the PDF design).
- Voice interviews, job discovery, company research, assessments, coding playground,
  roadmap, portfolio, documents, salary tools: **not implemented yet** (Phases 2–4) —
  their pages say exactly that.
- `next lint` reports 3 advisory warnings (kept: `<img>` for data-URL photos is
  intentional; one hook-dependency suggestion).
- Single-user local deployment (no auth) by design for Phases 1–4; multi-user access
  controls are a Phase 5 hardening item.

---

### 2026-11-29 — Phase 2 complete: Interview Preparation ✅

**Implemented:**
- **Job Description Analyzer & Resume Matching** (`/job-matching`) — paste or `.txt`
  upload of a job posting; deterministic extraction of title, company, salary,
  arrangement, location, experience/education requirements; required vs preferred
  split; honest requirement classification (`demonstrated` / `self-reported` /
  `partial` / `missing` / `unknown`) against the selected resume + profile; compatibility
  estimate with a prominent "not a hiring prediction" disclaimer; missing-keyword chips
  with "add only if true" guidance; transferable, negotiable ("preferred ≠ required —
  apply anyway"), and potential-disqualifier lists; study topics and resume
  modifications. Saved postings persist to `jobPosting`/`jobMatch`.
- **Company Research Center** (`/company-research`) — real web research via Tavily or
  Brave (configurable in `.env`), SSRF-guarded page fetching (http/https only; private/
  loopback rejected after DNS resolution), **manual text-paste fallback that always
  works offline**; deterministic report synthesis across 12 topics; every finding
  carries confidence + a clear Verified (official/fetched source) vs Unverified/AI
  estimate label + source URL + research date; "No reliable public information found"
  is stated instead of invention; saveable/refreshable reports (`company`,
  `companyResearch`, `researchSource`). Interview questions split into "publicly
  reported (source-linked)" vs "AI-generated practice questions — NOT the company's
  actual questions".
- **Interview Coach** (`/interview-coach`) — question packs for all 10 interview types
  (HR, recruiter, behavioral, situational, technical, hiring manager, panel, final,
  culture fit, salary), each question with why-asked, what's-evaluated, answer
  structure, common mistakes and likely follow-ups; **example answers built only from
  the user's real profile** with explicit "missing evidence" chips instead of
  fabrication; save-to-answer-bank; optional AI company/role-specific question
  generation (clearly labeled practice material, provider required).
- **Mock Interview Simulator** (`/interview-coach` → Mock interview tab) — one question
  at a time; ideal answers never shown before the attempt; coaching / standard / strict
  modes; follow-up probes challenge vague answers (materialized as next questions);
  optional per-answer timer; deterministic content-only scoring (relevance, clarity,
  grammar, professionalism, STAR structure, specificity, communication) — explicitly
  never personality/voice/accent; session reports with strongest/weakest answers, study
  topics, priority practice; transcripts saved and deletable.
- **Employment Gap Preparation** (`/interview-coach` → Employment gap tab) — four
  truthful answer variants (short recruiter / corporate / detailed / conversational)
  generated ONLY from user-supplied facts with visible `[PLACEHOLDERS]` and
  missing-evidence chips; honesty banner ("Never lie about dates, invent freelance
  work, or claim experience you do not have"); gap practice prompts; save-to-bank.
- **Personal Answer Bank** (`/answer-bank`) — flashcard CRUD with decks, search, status
  filters, bookmarks, "due today" spaced-repetition queue (difficult/needs-practice/
  familiar/mastered rescheduling 1/2/5/14 days), stats strip. Fully offline.

**Verification actually executed (2026-11-29):**
- `npm run typecheck` — 0 errors. `npm run lint` — passes (same 3 advisory warnings).
- `npm test` (Vitest) — **171/171 tests pass** (11 suites; +37 Phase 2 tests covering
  JD parsing/matching, feedback scoring, question bank integrity, honest gap variants,
  SSRF guards and HTML sanitization).
- `npm run test:e2e` (Playwright) — **11/11 pass** (Phase 1 spine + Phase 2 spine:
  JD analysis → question packs → mock interview feedback → gap honesty → answer bank).
- `npm run build` — production build succeeds with all new routes.

**Bugs found and fixed during Phase 2:**
1. PDF export laid out uncategorized skills one character per line (pdfkit `continued`
   text with a 2pt width), creating a spurious second page. Fixed + verified by
   re-render and text extraction; PDF rule headings now match the live preview.
2. `check-pdf-render.ts` parsed PDFs in-process after rendering (same pdf.js interleave
   corruption); now uses the isolated extractor.
3. JD matcher counted generic words ("experience") as partial evidence for unrelated
   requirements ("Experience with React"). Fixed + regression test.
4. `parseJobDescription` omitted the `certifications` field required by its schema.
   Fixed.

**Known Phase 2 limitations (honest list):**
- Mock interviews are text-only; voice (STT/TTS) is Phase 5.
- Company research depends on a configured search provider for web discovery; without
  one, the manual-paste path is the guaranteed mode (clearly labeled in the UI).
- AI question generation / research synthesis require a configured provider + consent;
  the deterministic paths always work.
- "Tailored resume generation" from a job match (spec §9) is planned as the Phase 2
  follow-up along with more question-bank depth and role-specific technical packs.

---

### 2026-11-29 — Phase 3 complete: Technical Development ✅

**Implemented:**
- **Technical Assessment Center** (`/technical-assessments`) — 6 tracks (IT Support,
  Software Development, Software QA, Data Analysis, Networking & Cybersecurity,
  General IT Aptitude) with **72 objective questions** (12 per track; mcq + scenario;
  6 beginner / 4 intermediate / 2 advanced each) — every question carries a teaching
  explanation and a single defensible answer. Answers/explanations never leave the
  server before submission. Deterministic grading (no AI grading of correctness),
  per-topic scores, guided study text, post-submission review with your answer vs the
  correct one, **personalized revision bank** (most-missed topics first, one-click
  export to the Answer Bank), and attempt history with deletion.
- **Coding Playground** (`/coding-playground`) — 8 JavaScript challenges with a
  syntax-highlighted editor, deterministic test suites, progressive hints, solution
  review, and completion history. Code executes ONLY in an isolated browser Web
  Worker that is terminated on a 3s timeout — the server never runs user code.
- **SQL Playground** — SQLite compiled to WebAssembly (sql.js) running fully in the
  browser against 5 seeded sample databases (sales, customers, employees, inventory,
  job applications) with 6 graded SQL challenges, starter queries, and schema viewer.
- **Career Path Engine** (`/career-paths`) — all 17 spec roles with evidence-based
  compatibility (profile + resume + assessment topic scores only), matched/missing
  skills framed as learnable gaps, entry requirements, ordered roadmap topics, project
  ideas, prep-time estimates **with explicit assumptions displayed**, no hardcoded
  salaries (dated public sources named instead), and 2–4 path side-by-side comparison
  with one-click roadmap generation.
- **Learning Roadmap** (`/learning-roadmap`) — deterministic 7/14/30/60/90-day plans
  generated from real weak topics (assessment misses → role skill gaps → low-scoring
  topics), mastered topics skipped (≥80 scores), free curated resources per topic,
  practical exercises + knowledge checks, phase structure (learn 45% / practice 35% /
  prove & apply 20%), task status tracking, assumptions + disclaimer always shown.
- Dashboard readiness now consumes real assessment + mock-interview evidence.

**Verification actually executed (2026-11-29):**
- `npm run typecheck` — 0 errors. `npm run lint` — passes (same 3 advisory warnings).
- `npm test` (Vitest) — **195/195 tests pass** (12 suites; +24 Phase 3 tests including
  **content-validation**: every challenge's official solution executes against its own
  test cases, and every SQL solution runs against the real sample databases).
- `npm run test:e2e` (Playwright) — **17/17 pass** (Phase 1 + 2 + 3 acceptance spines:
  assessment attempt with explanations → sandboxed JS run → sandboxed SQL query →
  career paths disclosures → 7-day roadmap generation).
- `npm run build` — production build succeeds with all new routes.

**Bugs found and fixed during Phase 3:**
1. Two of my own challenge-content errors (bad expected values) caught by the
   content-validation tests before shipping.
2. `sql.js` ships no types — added a scoped ambient declaration.
3. Browser WASM filename mismatch (`sql-wasm-browser.wasm`) broke the in-browser SQL
   engine; fixed and covered by e2e.
4. sql.js constructed with `new SQL()` instead of `new SQL.Database()` — fixed,
   covered by e2e.

**Known Phase 3 limitations (honest list):**
- Assessment banks cover the spec's core topic lists at 12 questions per track;
  deeper topic coverage and adaptive difficulty progression are growth items.
- The JS playground supports function-challenge style problems (not multi-file
  projects); the editor is a lightweight highlighted editor, not a full IDE.
- Written/reflective answers are guided by self-check lists (not auto-scored) —
  per spec, objective keys are preferred over AI-graded correctness.
- Roadmap regeneration is manual (re-generate when results change); automatic
  re-planning hooks are a Phase 5 enhancement.

---

### 2026-11-29 — Phase 4 complete: Career Productivity ✅

**Implemented:**
- **Job Discovery** (`/job-discovery`) — offline search-link builder for JobStreet PH,
  Indeed PH, Kalibrr, LinkedIn Jobs, and PhilJobNet (explicit ToS-compliance note:
  no scraping or access bypass; copy postings in to analyze safely) + **job posting
  safety checker**: deterministic red-flag detection (payment requests, credential
  harvesting, pyramiding language, unrealistic per-day income claims, pressure
  tactics, early government-ID requests, vague duties, free-email domains as LOW
  severity only) with positive signals and a standing disclaimer — **never declares a
  company fraudulent without evidence**. Saved postings with re-runnable reports.
- **Portfolio & Project Builder** (`/portfolio`) — 9 fully specified blueprints
  (help desk ticketing, inventory, sales dashboard, expense tracker, testing
  portfolio, API testing, SQL analysis, full-stack app, network documentation), each
  with objective, skills, requirements + implementation steps, milestones, testing
  requirements, README outline, resume bullets, and interview questions. Progress
  tracking, links/screenshots, copyable resume bullets, and the standing honesty
  banner (never present unfinished or AI-generated work as professional experience).
- **Career Document Generator** (`/documents`) — 12 document kinds (cover letter,
  application email, recruiter outreach, LinkedIn connection/About, confirmation,
  thank-you, follow-up, salary negotiation, intro, bio, reference request) generated
  ONLY from real profile/resume facts with `[PLACEHOLDERS]` + missing-evidence chips,
  editable drafts, save/copy/download, and the standing rule: **nothing is ever sent
  automatically**.
- **Salary & Negotiation Assistant** (`/salary`) — take-home estimator (withholding
  tax under TRAIN brackets, SSS, PhilHealth, Pag-IBIG employee shares) with every
  statutory input carrying an **effective date + official source link** and estimate
  labeling; monthly↔annual views; 13th-month note; remote vs on-site expense
  comparison with assumptions; multi-offer comparison; honest negotiation guidance
  (never invent leverage). No unverified figure is presented as current fact.
- **Interview Day Preparation** (`/interview-day`) — upcoming interviews with
  countdowns (reminders API), a compiled brief (company/role/resume version/
  technical topics/practice status/logistics) that lists **missing items as to-dos**,
  a format-aware preparation checklist, and the emergency 15-minute review sequence.
- **Application Analytics** (`/progress-analytics`) — funnel with stage-to-stage
  conversion ratios, drop-off insights framed as possible explanations (caveats
  displayed), timeline/status distribution, and an outcome journal.
- **AI Career Mentor** (`/mentor`) — persistent chat that answers the spec's core
  mentoring questions from real data via an offline evidence-based advisor (always
  works) with optional AI enrichment (consent-gated, clearly labeled per answer),
  evidence citations, concrete next actions, and an explicit no-guarantee disclaimer.
- New reminders API (interview/follow-up/study reminders with status tracking).
- Sidebar reorganized to final navigation (all items implemented — phase badges
  removed); the "planned pages" catch-all retired (unknown routes 404 cleanly).

**Verification actually executed (2026-11-29):**
- `npm run typecheck` — 0 errors. `npm run lint` — passes (same 3 advisory warnings).
- `npm test` (Vitest) — **226/226 tests pass** (15 suites; +31 Phase 4 tests covering
  the safety checker's scam/legit scenarios, TRAIN tax math and statutory shares,
  offer/expense comparison, document honesty (placeholders + never-fabricate),
  day-prep brief honesty + 15-minute timing, and portfolio blueprint completeness).
- `npm run test:e2e` (Playwright) — **24/24 pass** (Phase 1–4 acceptance spines:
  scam-posting flagging with disclaimer → portfolio blueprints → document
  placeholders + never-auto-send notice → dated statutory sources → interview-day
  brief → mentor mode label + evidence → analytics funnel).
- `npm run build` — production build succeeds with all new routes.

**Bugs found and fixed during Phase 4:**
1. `const` reassignment in the mentor advisor (caught by a subagent's typecheck).
2. The "15-minute review" sequence totaled 14 minutes — content fixed + test.
3. Two e2e selector mismatches against the real UI labels (tests fixed).

**Known Phase 4 limitations (honest list):**
- Job discovery provides legitimate search links + manual analysis only; automated
  aggregation from job boards is deliberately NOT implemented (ToS/robots compliance).
- The portfolio "website generator" (spec §22 optional) is not built; resume bullets
  + README outlines cover the practical need for now.
- Salary figures are documented estimates with effective dates (2024–2025 schedules);
  users are directed to official sources to verify before negotiating.
- The mentor's offline advisor covers the nine spec question intents; deeper
  multi-turn reasoning needs an AI provider (labeled when used).

---

### 2026-11-29 — Phase 5 complete: QA & Enhancements ✅

**Implemented:**
- **Voice interviews** (`src/lib/interview/speech.ts` + mock interview UI) — browser
  SpeechRecognition dictation into the answer field and speechSynthesis "read
  question aloud", with a standing privacy note: audio is processed by the user's
  browser/OS and is **never recorded or stored** — only the text transcript is saved.
  Graceful fallback: unsupported browsers keep full text mode.
- **Image OCR import** (PNG/JPG) — tesseract.js running entirely in the browser
  (images never leave the computer), progress UI, honest accuracy/internet caveats,
  and the same correction view as other imports. Legacy `.doc` remains unsupported
  with a clear explanation (binary format; save as .docx/.pdf/paste instead).
- **Offline access** — service worker (`public/sw.js`) with stale-while-revalidate
  caching for pages, assets, and GET APIs (saved resumes, answer bank, assessments,
  and study materials readable offline after first visit); the sensitive backup
  endpoint `/api/data` is explicitly never cached; non-GET passthrough; offline
  navigation fallback; a discreet "Offline — showing saved data" indicator
  (production builds only).
- **Security hardening** — middleware security headers (nosniff, X-Frame-Options,
  Referrer-Policy, Permissions-Policy with microphone=(self) for voice features),
  sliding-window rate limiting (20/min on AI-expensive routes, 300/min elsewhere,
  429 + Retry-After), and an **optional `APP_PASSWORD` access gate** for shared
  machines (Edge-safe HMAC session cookies, login page, honest "app is open"
  default). Contract tests for the limiter and the service worker.
- **Accessibility** — skip-to-content link (keyboard-first), landmarks, focusable
  main region, aria-live status regions (offline indicator, save states), reduced
  motion and focus-visible styles, labeled controls across features.
- **Comprehensive e2e** — phase5 suite covering skip-link reachability, voice
  controls + privacy note, OCR affordances, rate limiting, security headers, and
  the typed-confirmation delete flow (never executing the destructive action).
- **Docs site** (`docs/`) — GitHub Pages project homepage with real screenshots,
  feature tour, honest "why it runs locally" section, and quick-start.

**Verification actually executed (2026-11-29):**
- `npm run typecheck` — 0 errors. `npm run lint` — passes (3 known advisories).
- `npm test` (Vitest) — **240/240 tests pass** (17 suites; +14 Phase 5 tests:
  rate-limiter behavior, service-worker contract, day-prep/documents honesty).
- `npm run test:e2e` (Playwright) — **30/30 pass** across Phase 1–5 spines.
- `npm run build` — production build succeeds including the middleware.

**Known Phase 5 limitations (honest list):**
- PostgreSQL support is designed-for (portable schema conventions) but NOT shipped
  or tested — SQLite is the only verified database. Treated as future work.
- OCR quality depends on image clarity and downloads a ~2MB engine on first use.
- The rate limiter is single-process (documented); multi-instance deployments need
  a shared store. `APP_PASSWORD` is a lightweight access gate, not full multi-user
  auth (no per-user accounts/roles yet).
- Backups/restores cover the core tables (profile, resumes, versions, analyses,
  applications) — Phase 4/5 tables (flashcards, portfolios, documents, reminders)
  are not yet included in the JSON backup.

---

### 2026-11-30 — Tier 1 functional enhancements ✅

Closed the six biggest remaining functional gaps from the gap analysis:

- **Tailored resume generation** (`/job-matching` → "Generate tailored copy") —
  creates a separate tailored copy per application: honest headline, matched
  skills surfaced/reordered, keywords added ONLY when they already exist in the
  user's own content, everything missing reported as notes instead of invented.
  Master resume never modified. 6 honesty tests.
- **Full backup & restore** — the JSON backup now covers ALL 29 user-content
  tables (flashcards, portfolios, documents, reminders, roadmaps, interview
  sessions, assessments, research, postings…) with original IDs preserved so
  every relationship survives the round trip. Verified live end-to-end.
- **Global search + Command Palette (Ctrl/Cmd+K, `/`)** — fuzzy search across
  pages + resumes + applications + flashcards + documents + companies + projects
  + sessions, keyboard navigation, accessible combobox semantics, "Ctrl K"
  trigger in the topbar. 14 matcher tests.
- **Tracker calendar + custom labels** — month-grid calendar (interviews blue,
  follow-ups amber, applications muted, day click-through to the edit dialog)
  plus user-defined label chips with filtering across table/Kanban/calendar.
  Schema migration `0001_add_application_labels`. 22 calendar-math tests.
- **AI usage monitor** (Settings) — monthly requests/tokens/cost, live budget
  progress bar (amber/red near the limit), per-feature breakdown, metadata-only
  request log. Costs exactly as reported by providers (₱0 for free/local).
- **Mock interview history & comparison** — re-open past reports + full
  transcripts (deletable), cross-session score trend chart with deltas, and
  honest trend labeling ("insufficient data" below 3 scored sessions).
  17 history tests.

**Verification actually executed (2026-11-30):**
- `npm run typecheck` — 0 errors. `npm run lint` — passes (advisories only).
- `npm test` — **299/299 tests pass** (21 suites; +59 tests in this batch).
- `npm run test:e2e` — **30/30 pass** (all Phase 1–5 spines unaffected by the new features).
- `npm run build` — production build clean (migration runner made idempotent-
  tolerant after a concurrent double-apply race; state verified correct).
- Backup round-trip verified live against the real database.

---

## Known limitations (running list)

See the phase milestone lists above. Revisited each phase.
