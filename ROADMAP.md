# CareerForge AI — Roadmap

Development is phased so every phase ends with a working application.
Current status lives in `PROGRESS.md`; requirements live in `PROJECT_SPEC.md`.

---

## Phase 1 — Core Application and Resume Studio ✅ (complete — verified 2026-11-29)

**Goal: a functional end-to-end resume workflow plus job tracking.**

- [x] Project setup (Next.js 14 + TypeScript + Tailwind + Drizzle/SQLite)
- [x] Full relational schema (all 31 spec entities) + migrations + labeled seed
- [x] App shell: collapsible grouped sidebar, dark/light mode, responsive layout
- [x] Optional guided onboarding (skippable, resumable) → career profile
- [x] Profile page with transparent readiness estimate and improvement areas
- [x] Resume import: PDF, DOCX, TXT, RTF, pasted text; side-by-side correction view
- [x] Resume editor: sections CRUD/rename/reorder/hide, custom sections, photo,
      typography/margins/spacing/colour/page size, undo/redo, autosave, versions
- [x] 12 distinct templates with ATS labels and live preview; switching keeps content
- [x] Export: PDF (selectable text), DOCX, TXT, JSON backup/import, print mode,
      filename builder, export pre-flight validation
- [x] AI provider configuration (OpenAI / Gemini / Claude / OpenRouter / Ollama),
      server-side keys, consent gate, usage tracking
- [x] Resume analyzer: deterministic offline analysis + optional AI enrichment,
      category scores, severity levels, before/after suggestions
- [x] Job application tracker: table + Kanban, statuses, search/filters, CSV export,
      follow-up dates, duplicate detection, archive
- [x] Dashboard: readiness indicator, "What should I do today?", conversion stats
- [x] Unit tests + smoke e2e tests, lint, typecheck, production build verified

**Known Phase 1 limitations (honest list):**
- Image (PNG/JPG) resume import with OCR is not implemented (Phase 5).
- Legacy binary `.doc` parsing is not supported (only `.docx`); the UI says so clearly.
- AI rewrite tools ("improve this bullet") require a configured provider; the rest of
  the editor works fully offline.
- DOCX export approximates template styling (fonts/colours/structure); exotic layouts
  render as clean single-column Word documents.

---

## Phase 2 — Interview Preparation ✅ (complete — verified 2026-11-29)

- [x] Job description analyzer (URL guidance / text / upload) with requirement classification
- [x] Company research center with search API integration and source citations
      (manual paste fallback works without any API key)
- [x] Personalized interview question packs per interview type (+ optional AI
      company/role-specific generation)
- [x] Text-based mock interview simulator with follow-up probing
- [x] Interview scoring and detailed feedback reports (content-only, transparent)
- [x] Employment gap preparation module (truthful answer variants + practice)
- [x] Personal answer bank with categories and search

**Phase 2 follow-ups (deferred, tracked as open work):**
- [ ] Tailored resume generation from a job match (never modifies the master resume)
- [ ] Deeper question bank + role-specific technical question packs

## Phase 3 — Technical Development ✅ (complete — verified 2026-11-29)

- [x] Technical assessment tracks (6 tracks, 72 objective questions with explanations)
- [x] Objective scoring + explanations + personalized revision bank for wrong answers
- [x] Skill gap analysis feeding the roadmap (weak topics → plan tasks)
- [x] Coding playground (browser Web Worker sandbox, test cases, hints, history)
- [x] SQL exercises on 5 seeded sample databases (browser WASM sandbox)
- [x] Career path recommendation engine (17 roles, side-by-side comparison)
- [x] Personalized learning roadmap (7/14/30/60/90-day plans) with spaced repetition
      (Answer Bank intervals) and mastered-topic skipping

**Phase 3 follow-ups (deferred, tracked as open work):**
- [ ] Adaptive difficulty progression across attempts
- [ ] Deeper question-bank coverage per topic

## Phase 4 — Career Productivity ✅ (complete — verified 2026-11-29)

- [x] Job discovery (legitimate external search links + manual import; ToS-compliant)
- [x] Job posting safety checker (warning signs + evidence; never declares fraud)
- [x] Portfolio & project builder (9 role-matched blueprints with full guidance)
- [x] Career document generator (12 kinds, honest placeholders, never auto-sends)
- [x] Salary & negotiation assistant (PHP focus, dated statutory estimates)
- [x] Interview day preparation pages + checklist + 15-minute review mode
- [x] Application analytics with drop-off explanations (framed as possibilities)
- [x] Persistent AI career mentor chat with authorized context (offline advisor core)

**Phase 4 follow-ups (deferred, tracked as open work):**
- [ ] Optional portfolio website generator from completed projects
- [ ] Optional search-API job discovery enhancement (when a provider is configured)

## Tier 1 functional enhancements ✅ (complete — verified 2026-11-30)

Gap-analysis batch closing the six biggest functional gaps:
- [x] Tailored resume generation from a job match (master never modified)
- [x] Full backup/restore across all 29 user-content tables (IDs preserved)
- [x] Global search + Command Palette (Ctrl+K) + keyboard navigation
- [x] Tracker calendar view + custom status labels
- [x] AI usage monitor with live budget tracking
- [x] Mock interview history, transcripts, and cross-session comparison

## Phase 5 — Quality Assurance and Enhancements ✅ (complete — verified 2026-11-29)

- [x] Voice interview support (browser STT/TTS, no recordings retained — text only)
- [x] Accessibility improvements (skip link, landmarks, aria-live states, reduced motion)
- [x] Offline access to saved materials (service worker; backups never cached)
- [x] OCR-based resume import (PNG/JPG in-browser via tesseract.js)
- [x] Security hardening (headers, rate limiting, optional APP_PASSWORD access gate)
- [x] Comprehensive Playwright e2e suite (30 tests across Phase 1–5 spines)
- [ ] Backup/restore expansion to Phase 4/5 tables (flashcards, portfolios, documents)
- [ ] PostgreSQL deployment support (schema kept portable; untested — future work)
- [ ] Full multi-user authentication (roles/accounts) for shared deployments

---

## Maintenance items (continuous)

- Update `PROGRESS.md` after every milestone with honest limitations.
- Keep `.env.example`, README troubleshooting, and TESTING.md in sync with reality.
- Never report tests or features as working unless verified in this repository.
