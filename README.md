# CareerForge AI

A personal, AI-powered career development and job-readiness platform built for
IT job seekers in the Philippines — an interconnected career ecosystem covering
resume building and analysis, job matching, company research, interview preparation,
technical practice, learning roadmaps, and application tracking.

**Design principles:** works fully offline for core features (resume studio, exports,
job tracker, deterministic resume analysis), adds AI superpowers when you configure a
provider, never fabricates experience or achievements, and keeps your data on your own
computer by default. See `PROJECT_SPEC.md` for the full specification.

---

## 1. Requirements (Windows)

| Software | Version | Purpose |
|---|---|---|
| Node.js | 18.18+ (20 LTS recommended; 21.x also works) | Runtime — https://nodejs.org |
| npm | 10+ | Bundled with Node.js |
| Git (optional) | any | Version control |
| Ollama (optional) | latest | Free local AI models — https://ollama.com |

No database server is needed: local development uses a SQLite file created
automatically.

## 2. Installation

```powershell
cd careerforge-ai
npm install
```

## 3. Environment variables

```powershell
Copy-Item .env.example .env
```

Open `.env` and configure what you need:

- **Database** — defaults work out of the box (`file:./careerforge.db`).
- **AI provider** — set `AI_PROVIDER` to `openai`, `gemini`, `claude`, `openrouter`,
  or `ollama`. Leaving it as `none` keeps every core feature usable.
- **API keys** — put the key for your chosen provider in its variable. Keys are read
  only on the server and never shipped to the browser.

### Free / low-cost AI options

- **Ollama (recommended, free & private):** install from ollama.com, run
  `ollama pull llama3.2`, then set `AI_PROVIDER=ollama`. Nothing leaves your computer.
- **Google Gemini:** free tier at aistudio.google.com → `AI_PROVIDER=gemini`.
- **OpenRouter:** several free models (e.g. `meta-llama/llama-3.1-8b-instruct:free`) →
  `AI_PROVIDER=openrouter`.
- **OpenAI / Claude:** paid; set a low `AI_MONTHLY_BUDGET_USD` in `.env` to cap spend.

## 4. Database initialization

```powershell
npm run db:migrate   # create tables
npm run db:seed      # optional: load clearly-labeled demo data
```

`npm run db:reset` drops and recreates local development data (destructive — dev only).

## 5. Run the application

```powershell
npm run dev        # development: http://localhost:3000
npm run build      # production build
npm start          # serve the production build
```

First launch shows an optional guided onboarding (skippable and resumable). You can
start by importing your existing resume from **Resume Studio → Import**.

## 6. Tests and checks

```powershell
npm run typecheck
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end smoke tests (Playwright; first run downloads a browser)
```

## 7. Backup and restoration

- **Full data backup:** Settings → Data → *Export all data* writes a JSON backup
  (profile, resumes, versions, applications, settings).
- **Resume-level backup:** Resume Studio → Export → *JSON backup*.
- **Database file:** copy `careerforge.db` while the app is stopped.
- **Restore:** Settings → Data → *Import backup*, or resume JSON import in Resume
  Studio. Importing replaces/merges only the records included in the backup.

## 8. Privacy

- All personal data lives in the local SQLite file on your computer.
- Resume content is sent to an external AI provider **only** when you have configured
  one **and** given consent in the app; you can enable contact-info redaction first.
- With `AI_PROVIDER=ollama`, nothing leaves your machine.
- Settings → Data → *Delete all data* permanently removes everything.

## 9. Troubleshooting (Windows)

| Problem | Fix |
|---|---|
| `better-sqlite3` build errors on `npm install` | Install Node.js LTS, delete `node_modules`, run `npm install` again. If needed: `npm install --build-from-source` with the "Desktop development with C++" workload installed. |
| `EPERM` or file-locked errors | Close running `next dev`/`node` processes, then retry. |
| Port 3000 already in use | `npm run dev -- -p 3001` |
| `AI_PROVIDER` features say "not configured" | Expected without keys — set the provider key in `.env` and restart `npm run dev`. |
| Ollama connection refused | Start the Ollama desktop app; check `OLLAMA_BASE_URL`. |
| PDF export missing text | You are on an old build — PDFs are generated server-side with selectable text; rebuild with `npm run build`. |
| Playwright browser missing | `npx playwright install chromium` (needs internet once). |

## 10. Documentation map

| File | Contents |
|---|---|
| `PROJECT_SPEC.md` | Full product specification |
| `ARCHITECTURE.md` | Stack, data model, AI subsystem, security |
| `ROADMAP.md` | Phased delivery plan |
| `PROGRESS.md` | Honest implementation status and limitations |
| `TESTING.md` | Test strategy and manual verification checklist |
| `AGENTS.md` | Working agreement for AI development agents |
