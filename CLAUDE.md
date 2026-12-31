# Djembe Rhythm Builder

A web app for composing djembe rhythms on an iPad, with rhythms stored on the device.

## Agent workflow

Read these before starting work:

- `agent_instructions/requirements/main_requirements.md` — source of truth for what the
  project must do. Additional requirement docs live alongside it.
- `agent_instructions/user_feedback/` — the user's corrections and reviews. Newer
  feedback overrides older feedback and overrides the requirements where they conflict.
  Record significant feedback here as `YYYY-MM-DD-<topic>.md` (copy `_TEMPLATE.md`).
- `agent_instructions/agent_plans/` — before non-trivial work, write a plan here as
  `YYYY-MM-DD-<topic>.md` (goal, approach, steps, risks). Update its status when the work
  lands or is abandoned. Copy `_TEMPLATE.md` to start.
- `agent_instructions/decisions.md` — append an entry whenever a choice is made that a
  future session might otherwise second-guess or undo.

## Commands

- Run: `npm run dev`
- Build: `npm run build` (type-checks first)
- Unit tests: `npm test`
- Browser tests: `npm run test:e2e` (WebKit and Chromium; first run
  `npx playwright install webkit chromium`)
- Lint: `npm run lint`; format: `npm run format`
- Deploy: push to `main`. CI tests, then publishes to
  https://verlynfischer.com/djembe-rhythm-builder/ (the account's Pages custom domain).

## Stack & layout

TypeScript, React, Vite, `vite-plugin-pwa`, jsPDF, Vitest, Playwright.

- `src/model/` — data types, pure editing operations, undo, validation. No UI or storage.
- `src/storage/` — the `RhythmStore` interface and its OPFS implementation.
- `src/io/` — import/export data, PDF layout and drawing, share sheet or download.
- `src/ui/` — screens. `Tree.tsx` draws the notation for both Read and Edit modes.
- `e2e/` — browser tests.

## Conventions

- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:` …)
- Every edit to a rhythm is a pure function in `src/model/rhythm.ts` that returns the same
  object when nothing changed. Undo, autosave and redraw rely on this.
- Changing the saved format means raising `SCHEMA_VERSION` and still reading old versions:
  users' rhythms and backups exist only on their devices.

## Constraints & gotchas

- Target is iPad Safari/WebKit. Desktop tests do not prove Pencil, share sheet, offline or
  Home Screen behavior; those need the user's iPad.
- WebKit refuses OPFS in private sessions, and Playwright's WebKit shares OPFS between
  profiles for the same origin. `e2e/fixtures.ts` works around both.
- Some browsers lack `createWritable`, so `opfs.ts` falls back to `writer.worker.ts`. That
  path writes a spare `.json.tmp` first, because it overwrites files in place.
- Vite allows one preview server per project at a time.
- `base` in `vite.config.ts` must match the GitHub repository name.
- New blank notes are all the same object, so find notes by position, not identity.
- Note colors are defined twice: `src/ui/styles.css` and `src/io/pdf.ts`.
- The PDF fonts only cover Latin-1; `pdfText` replaces other characters.
- The repository is public. Commit with the GitHub noreply address set in local git config.

## State of play

- 2026-12-30: First version built. Next step: the user checks it on the iPad against the
  acceptance criteria, and then the plan's steps can be ticked.
- 2026-12-30: Open bug from the user's testing: at some point notes stop responding until the
  rhythm is reopened. Not reproduced on desktop; waiting for details from the user.
