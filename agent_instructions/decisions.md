# Decisions

Append-only. Newest at the bottom. Record the choice, why, and what was rejected —
the code shows *what*, this file preserves *why*.

<!--
## YYYY-MM-DD — <decision title>

- **Decision:** <what was chosen>
- **Why:** <reasoning, constraints>
- **Rejected:** <alternatives considered and why not>
- **Decided by:** <user | agent, with user approval>
-->

## 2026-12-30 — Offline web app on GitHub Pages, public repository

- **Decision:** An installable static web app with no backend or accounts. Rhythms stay on
  the iPad.
- **Why:** The user wants neither a native nor a hosted app, but OPFS and offline use need
  an HTTPS origin. Pages on a free account needs a public repository.
- **Decided by:** user

## 2026-12-30 — A measure is 4 notes in 4-time and 3 in 3-time

- **Decision:** A phrase is always 4 measures, so 16 or 12 notes on one line. The time
  signature is fixed when a rhythm is created.
- **Rejected:** A full bar of 16 or 12 notes per measure.
- **Decided by:** user

## 2026-12-30 — OPFS behind a small storage interface

- **Decision:** One JSON file per rhythm in OPFS, reached only through `RhythmStore`.
- **Why:** The user suggested OPFS. The interface keeps a move to IndexedDB cheap.
- **Decided by:** user, with the agent's interface

## 2026-12-30 — Custom pointer dragging instead of HTML drag and drop

- **Decision:** `useDrag.ts` handles pointer events and picks the nearest `[data-gap]`.
- **Why:** HTML drag and drop needs a long press on iPad and handles nested lists poorly.
- **Decided by:** agent

## 2026-12-30 — App updates wait for the user

- **Decision:** The service worker uses "prompt" mode, with an Update button on the list.
- **Why:** An automatic reload could interrupt an edit.
- **Decided by:** agent
