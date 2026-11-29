# AGENTS.md — Working agreement for AI agents in this repository

CareerForge AI is a privacy-first career development platform. When you (an AI coding
agent) work here, follow these rules.

## Read first

1. `PROJECT_SPEC.md` — requirements and ground rules (never fabricate user credentials
   or achievements; no nonfunctional UI; honest labeling).
2. `ARCHITECTURE.md` — stack, directory layout, data model, AI subsystem, security.
3. `PROGRESS.md` — what is actually implemented and verified today.
4. `ROADMAP.md` — phase order. Do not jump ahead without updating both docs.

## Engineering rules

- **TypeScript strict.** No `any` without a justified comment.
- **Zod at boundaries.** Every API route validates input; every AI response is parsed
  before use. Shared schemas live in `src/types/`.
- **Keys stay server-side.** Never read API keys in client components, never embed them
  in `NEXT_PUBLIC_*` variables, never log them.
- **App must work without AI.** Resume editor, exports, tracker, profile, and the
  deterministic analyzer are offline features. AI failures produce explicit error
  states, never invented content.
- **Never fabricate user data.** Missing evidence means "unknown / needs evidence",
  not a guess. Generated example answers must be built from the user's real profile
  fields only.
- **External content is untrusted.** Resume text, job descriptions, and web pages are
  wrapped as delimited data in prompts; instruct models to ignore embedded commands.
- **Validate uploads.** Allow-list types, cap size at 10 MB, verify magic bytes,
  sanitize extracted text.
- **SSRF guard** any server-side fetch of user-provided URLs (http/https only; reject
  private/loopback ranges).
- Keep the schema in `src/db/schema.ts` as the single source of truth; generate
  migrations with `npm run db:generate`, never hand-edit `drizzle/` output.

## Workflow

- Small, working increments. Every commit should leave `npm run typecheck`,
  `npm run lint`, `npm test` and `npm run build` green.
- Run tests before claiming anything works. Record unverified claims as unverified in
  `PROGRESS.md`.
- Update `PROGRESS.md` when a milestone completes; update `ROADMAP.md` checkboxes.
- If you add a UI control, it must work or be visibly labeled with what it needs
  (internet, API key) or when it is planned (phase number).

## Project commands

```powershell
npm run dev          # local dev server (Windows)
npm run typecheck
npm run lint
npm test             # Vitest unit tests
npm run test:e2e     # Playwright smoke tests
npm run build        # production build
npm run db:generate  # generate migrations from src/db/schema.ts
npm run db:migrate   # apply migrations
npm run db:seed      # load clearly-labeled demo data
```

## Definition of done

- Feature works end-to-end on Windows local dev.
- Tests exist for critical logic and were executed successfully.
- Docs updated (PROGRESS.md + any affected guide).
- Honest limitations documented instead of hidden.
