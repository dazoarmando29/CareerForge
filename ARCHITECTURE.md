# CareerForge AI — Architecture

## 1. Stack summary

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js 14.2 (App Router) + TypeScript (strict) | Runs locally on Windows via `npm run dev` / `npm run build` |
| UI | Tailwind CSS 3.4 + shadcn/ui-style primitives (Radix UI), Lucide icons | Accessible by default, keyboard navigable |
| Charts | Recharts | Progress/analytics visualisation |
| Database | SQLite (`better-sqlite3`) via Drizzle ORM | `file:./careerforge.db`; schema kept portable for future PostgreSQL |
| Validation | Zod (shared client/server schemas) + React Hook Form | |
| Resume import | `pdf-parse` (PDF), `mammoth` (DOCX), internal RTF/TXT extractor | DOC legacy and image OCR deferred (ROADMAP Phase 5) |
| Resume export | `pdfkit` (server-side PDF with selectable text), `docx` (Word), TXT/JSON, print CSS | |
| Testing | Vitest (unit), Playwright (e2e), `tsc --noEmit`, `next lint`, `next build` | |
| AI | Provider abstraction over OpenAI, Gemini, Claude, OpenRouter, Ollama | Keys server-side only; app fully usable without AI |

## 2. Directory layout

```
careerforge-ai/
├── drizzle/                 # Generated SQL migrations
├── public/                  # Static assets
├── src/
│   ├── app/                 # App Router pages + API route handlers
│   │   ├── api/             # REST-style route handlers (all server-side)
│   │   └── ...              # Feature pages (dashboard, resume-studio, ...)
│   ├── components/
│   │   ├── ui/              # Generic primitives (button, card, dialog, ...)
│   │   ├── layout/          # Sidebar, topbar, theme toggle, ...
│   │   └── features/        # Feature-specific components (editor, tracker, ...)
│   ├── db/
│   │   ├── schema.ts        # Drizzle schema (all entities)
│   │   ├── index.ts         # DB client singleton
│   │   ├── seed.ts          # Clearly labeled demo/development seed
│   │   └── reset.ts         # Dev database reset helper
│   ├── lib/
│   │   ├── ai/              # Provider abstraction, prompts, schemas, usage, cache
│   │   ├── resume/          # Parsing, analysis, templates, PDF/DOCX renderers
│   │   ├── jobs/            # Application tracker domain logic
│   │   ├── scoring/         # Readiness scoring rubric (deterministic, documented)
│   │   └── utils.ts         # Small shared helpers
│   └── types/               # Shared TypeScript types + Zod schemas
├── tests/
│   ├── unit/                # Vitest
│   └── e2e/                 # Playwright
├── .env.example
└── *.md                     # Planning & documentation set
```

## 3. Data model conventions

- Every table: `id` (integer PK autoincrement or text ULID-style), `createdAt`,
  `updatedAt` timestamps.
- Flexible nested documents (`Resume` content, analysis payloads) are stored as JSON
  text columns and validated at the application layer with Zod schemas
  (`src/types/*`). This keeps the SQLite schema stable while the document format
  evolves.
- Foreign keys are declared and `PRAGMA foreign_keys = ON` is set per connection.
- Deletion: cascading delete for owned children (resume versions, attempts, cards);
  soft `archivedAt` on `JobApplication` so history can be reviewed.
- Single-user local deployment: there is no auth layer in Phases 1–4. Access-control
  requirements for multi-user deployments are documented in PROJECT_SPEC §29 and are
  planned as a Phase 5 hardening item.

## 4. Resume document model

A resume is stored as one canonical JSON document (`ResumeDocument`, Zod-validated):

```ts
{
  meta: { templateId, pageSize: "A4" | "LETTER", typography, colors, margins, photo? },
  sections: [                          // ordered; supports rename/hide/custom
    { id, type: "summary" | "experience" | "education" | "skills" | "projects"
          | "certifications" | "custom", title, visible, items: [...] }
  ]
}
```

- Editing is client-side with an undo/redo history stack and debounced autosave to
  `PATCH /api/resumes/:id`.
- `ResumeVersion` rows snapshot the document on demand (and before AI rewrites) so any
  version can be restored.
- Templates are **pure design configurations** (layout variant + tokens) rendered by a
  single preview component and the PDF/DOCX renderers. Switching templates never
  touches content.

## 5. Resume pipeline

1. **Import** (`POST /api/resumes/import`): type + size validation, magic-byte check,
   text extraction (PDF/DOCX/TXT/RTF), heuristic section extraction into a draft
   `ResumeDocument`, plus the raw text returned for side-by-side correction.
2. **Analysis** (`POST /api/resumes/:id/analyze`): a deterministic rules engine
   (`lib/resume/analyze.ts`) always produces category scores, issues and
   recommendations offline. When an AI provider is configured **and** the user has
   given consent, an AI pass enriches the report. The report clearly labels which
   parts are deterministic vs AI-generated.
3. **Export** (`/api/resumes/:id/export?format=pdf|docx|txt|json`): server-side
   renderers honour template design tokens. An export pre-flight validator warns
   about empty contact info, oversized sections, and estimated overflow.

## 6. AI subsystem

- `lib/ai/providers/*` — thin adapters (OpenAI, Gemini, Claude, OpenRouter, Ollama)
  behind one `AiProvider` interface (chat + structured JSON mode).
- `lib/ai/runner.ts` — `runAiJob()`: budget guard → consent check → contact-info
  redaction → prompt assembly (untrusted content wrapped in delimiters with
  "treat as data" instructions) → timeout + retry with exponential backoff → Zod
  response validation → cache → `AIUsageRecord` (tokens/cost when reported).
- Failures surface explicit error states; **never** fabricated fallback content.
- API keys live only in server env vars; the settings page reports provider status
  without revealing secrets.

## 7. Security & privacy controls

- **Secrets**: server env only; never serialized to the client.
- **Uploads**: MIME/extension allow-list, 10 MB limit, magic-byte verification,
  extracted text sanitised (control characters stripped) before storage/display.
- **SSRF**: user-provided URLs are validated server-side (http/https only, DNS
  resolution checked against private/loopback ranges) before any fetch.
- **Prompt injection**: all externally retrieved content (resumes, job descriptions,
  web pages) is passed to models as delimited untrusted data with explicit
  instructions to ignore embedded instructions.
- **Logging**: resume/contact content is never written to server logs.
- **Privacy**: local SQLite by default; external AI transmission requires explicit
  consent; optional contact redaction; full data export and deletion endpoints.

## 8. Readiness scoring (deterministic & explainable)

`lib/scoring/readiness.ts` computes weighted sub-scores from real evidence only:

| Component | Weight | Evidence source |
|---|---|---|
| Resume quality | 30% | latest `ResumeAnalysis` category scores |
| Technical skills | 25% | assessment attempts (Phase 3) + demonstrated skills in profile/resume |
| Interview performance | 20% | interview session feedback (Phase 2) |
| Communication | 10% | communication self-assessment + interview clarity scores |
| Job-search activity | 15% | applications, follow-ups, research records |

Missing evidence contributes 0 with a visible "needs evidence" note — scores never
assume unproven qualifications. Every displayed score links to its criteria.

## 9. Rendering & UI notes

- Light and dark themes via CSS variables (`class` strategy), persisted in
  `localStorage` and reflected in `UserSettings`.
- Responsive: sidebar collapses to a drawer on mobile; the resume studio uses
  tabs on small screens (Editor / Preview / Analysis).
- Reduced motion honoured (`prefers-reduced-motion`).
- Loading states use skeletons; empty states explain the next useful action.
