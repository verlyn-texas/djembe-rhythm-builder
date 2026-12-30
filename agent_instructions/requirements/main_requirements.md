# Djembe Rhythm Builder — Main Requirements

_Last updated: 2026-12-30_

> Initial outline. The user will supply detailed requirements later; do not treat this as complete.

## Purpose

Let a user compose djembe rhythms on an iPad.

## Goals

- Compose djembe rhythms on an iPad
- Keep the user's rhythms in storage on the iPad itself

## Non-goals

- A native iOS/iPadOS application (stated as a preference)
- A hosted application (stated as a preference; exact meaning is Q-01)

## Functional requirements

| ID   | Requirement                                                   | Priority (Must/Should/Could) | Status |
|------|---------------------------------------------------------------|------------------------------|--------|
| R-01 | The user can compose djembe rhythms on an iPad                | Must                         | Open   |
| R-02 | Rhythms are read from and written to storage on the iPad      | Must                         | Open   |

## Constraints

- Runs on iPad without being a native app, so in practice a web app in Safari/WebKit.
- OPFS (Origin Private File System) is the user's suggested storage, not a settled choice.
- OPFS and service workers need a secure origin (HTTPS). An HTML file opened from the
  iPad Files app does not provide one, so the app's files must be served from somewhere
  at least once.
- OPFS is private to the browser: its files do not appear in the Files app, and are lost
  if the site data or installed web app is removed. Backup needs an explicit export.

## Acceptance criteria

- TBD

## Open questions

- **Q-01:** Does "not hosted" rule out static hosting of the app's files? Proposed: an
  installable, offline web app loaded once from a static HTTPS host, with no backend,
  no accounts, and all rhythms kept on the iPad.
- **Q-02:** Are export/import of rhythms (Files app, AirDrop) required?
- **Q-03:** Detailed composing requirements: strokes, notation, meters, multiple parts,
  playback and tempo. To come from the user.
- **Q-04:** Which iPad model and iPadOS version must be supported?
