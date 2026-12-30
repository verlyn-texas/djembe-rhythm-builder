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

- Build: TBD
- Test: TBD
- Run: TBD
- Lint/format: TBD

## Stack & layout

- Stack: TBD (web app; framework undecided)
- `agent_instructions/` — requirements, plans, feedback, decisions. No app code yet.

## Conventions

- Commits: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:` …)

## Constraints & gotchas

- Target is iPad Safari/WebKit; working in desktop Chrome is not evidence it works there.
- OPFS needs an HTTPS origin; opening a local HTML file on the iPad will not work. See
  Constraints and Q-01 in the main requirements.

## State of play

- 2026-12-30: Project scaffolded. Next step: user supplies detailed requirements and
  answers Q-01 (delivery), then choose a stack.
