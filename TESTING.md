# CareerForge AI — Testing Guide

## Tooling

| Layer | Tool | Location |
|---|---|---|
| Unit / integration | Vitest | `tests/unit/**/*.test.ts` |
| End-to-end | Playwright | `tests/e2e/**/*.spec.ts` |
| Static checks | `tsc --noEmit`, `next lint` | project root |
| Production check | `next build` | project root |

## Commands

```powershell
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint (next config)
npm test            # Vitest unit suite
npm run test:e2e    # Playwright (starts dev server automatically)
npm run build       # Production build (also runs type checking)
```

## What is covered (Phase 1)

Unit tests (Vitest, 134 tests across 7 suites) cover the riskiest pure logic:

- **Resume parsing** (`resume-parse.test.ts`) — RTF/TXT extraction, text sanitizing,
  upload validation (type, 10 MB size, magic bytes), unsupported `.doc`/image
  rejection, heuristic structuring into a schema-valid `ResumeDocument`.
- **Resume analysis** (`resume-analyze.test.ts`) — deterministic scoring rubric:
  ATS checks, measurable-achievement detection, buzzword/tone detection, sensitive
  info detection, severity assignment, keyword alignment, before/after generation.
- **Template system** (`templates.test.ts`) — registry integrity (12 templates,
  unique ids, ATS metadata), fallback behaviour, content preservation on switch.
- **Export** (`export-validation.test.ts`) — plain-text serializer, pre-flight
  validation rules, hidden-section handling.
- **Job tracker domain** (`tracker.test.ts`) — duplicate detection, CSV export
  (BOM, escaping, date formatting), funnel maths, drop-off insights, status ranking.
- **Readiness scoring** (`readiness.test.ts`) — evidence weighting, "needs evidence"
  behaviour, priority ordering, activity score caps.
- **AI safety** (`ai-safety.test.ts`) — contact redaction (incl. multi-segment
  profile URLs), untrusted-content wrapping, robust JSON extraction.
- **Job description matching** (`jd-parse.test.ts`, Phase 2) — extraction of title/
  company/salary/arrangement, required-vs-preferred split, honest requirement states,
  generic-token partial-match regression, compatibility bounds and disclaimers.
- **Interview feedback & bank** (`interview-feedback.test.ts`, Phase 2) — STAR
  detection, specificity/structure scoring, follow-up probing of vague answers,
  deterministic "never invent improved answers", question-bank integrity.
- **Honest answer scaffolding** (`answers.test.ts`, Phase 2) — profile-grounded
  examples with no fabricated facts, gap variants with visible placeholders, and a
  never-advise-lying guarantee.
- **Research safety** (`research-safety.test.ts`, Phase 2) — HTML sanitization,
  SSRF guard (protocols, localhost, private IP ranges, malformed URLs).
- **Coding/SQL content validation** (`coding-content.test.ts`, Phase 3) — every
  JavaScript challenge's official solution executes against its own test cases (and
  its starter code is verified NOT to pass accidentally); every SQL solution runs
  against the real sample databases via sql.js and matches expected rows; dataset
  schemas execute cleanly.
- **Posting safety** (`safety.test.ts`, Phase 4) — scam patterns (payment requests,
  credential harvesting, pyramiding, income claims, pressure tactics, early ID
  requests), the free-email LOW-severity rule, clean-posting positive signals, and
  the never-declare-fraud disclaimer guarantee.
- **Salary math** (`salary.test.ts`, Phase 4) — TRAIN tax brackets, SSS/PhilHealth/
  Pag-IBIG employee shares, net/effective-rate consistency, estimate labeling with
  effective dates, expense and offer comparisons, honest negotiation guidance.
- **Documents & day prep** (`documents.test.ts`, Phase 4) — 12 document kinds built
  from real facts only (placeholders + missing-evidence instead of fabrication),
  interview-day brief honesty (missing items listed), exact 15-minute review timing,
  format-aware checklists, and portfolio blueprint completeness.

Playwright smoke tests cover the acceptance spines:
- Phase 1 (`smoke.spec.ts`, 6 tests): dashboard → paste import → template switch
  preserves content → export pre-flight + PDF download → job application creation →
  planned-page honesty.
- Phase 2 (`phase2.spec.ts`, 5 tests): job-description analysis with honest
  classification → question pack guidance → mock interview answer + content feedback →
  employment-gap honesty banner → answer bank card creation.
- Phase 3 (`phase3.spec.ts`, 6 tests): assessment attempt with explanations +
  revision items → sandboxed JS runner (starter fails honestly, solution passes) →
  in-browser SQL query → career-path disclosures → 7-day roadmap generation.
- Phase 4 (`phase4.spec.ts`, 7 tests): scam-posting flagging with disclaimer →
  portfolio blueprints → document placeholders + never-auto-send notice → dated
  statutory sources → interview-day brief → mentor mode label + evidence →
  analytics funnel.

PDF render verification (manual, `scripts/check-pdf-render.ts`): generates PDFs for
sample templates and asserts the text layer is selectable.

## Manual verification checklist (per release)

- [ ] Dashboard renders with real (seeded or user) data and empty-state guidance.
- [ ] Resume import: PDF and DOCX upload both extract; side-by-side correction works.
- [ ] Editor: undo/redo, reorder, hide, custom section, autosave after refresh.
- [ ] Template switch keeps all content; preview matches exported PDF layout.
- [ ] Exported PDF has selectable text, no clipping, no watermark; DOCX opens in Word.
- [ ] Job tracker: create/edit/move status in Kanban, CSV export opens in Excel.
- [ ] Settings page shows provider status without leaking secrets.
- [ ] Dark mode and mobile (375px) layouts usable.
- [ ] With `AI_PROVIDER=none`, no feature crashes; AI panels explain configuration.

## Honest reporting policy

Tests are only reported as passing after being executed in this repository during the
current work session. If a suite could not run (e.g. Playwright browsers unavailable
offline), that fact is recorded in `PROGRESS.md` instead of claiming success.

## Error-condition tests (required by spec §33)

- Invalid file upload (wrong type, oversized) → clear validation message.
- Missing API key → AI panels show configuration guidance, app stays usable.
- Simulated provider failure → retry then explicit error state, no fabricated output.
- Network failure during research/analysis → cached data or clear retry affordance.
