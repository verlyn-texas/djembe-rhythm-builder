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
- Playing the rhythm with audio playback.
- Providing Duduns parts.

## Functional requirements

### Definitions

- The application will support the following heirachical objects:
  - Rhythms
    - Phrases
      - Measures
        - Notes
### Notation
- The system must support the following types of notes:

  - Tone (designated by `T`)
  - Bass (designated by `B`)
  - Slap (designated by `X`)
  - Rest (designated by `-`)
- For each type of the note the system must support the following accents

  - Flam
    - A flam is the main note preceded by another note.  For tone, there are three:
      - Tone-Tone Tone (designated a superscript `T` in front of a `T`)
      - Base-Tone
      - Slap-Tone
  - Muted (designated by a downward curve above the note)

- The number of notes per measure must be able to be set by selecting a time signature for a rhythm.  It must be possible to designate rhythms as either:

  - 3-time
  - 4-time
- A phrase must alays include 4 measures

- There must be a means to name a phrase

- It must be possible to indicate how many time a phrase repeats

- There must be a means to group phrases and indicate how many times the group repeats

  - It must be possible to nest repeating groups
- It must be possible to put phrases into section and name the sections.  For example, "Intro", "Accompaniement", "Outro"


### Interactions

- There must be a list of rhythms.  A user must be able to:

  - Add
  - Copy
  - Delete
  - Open
  - Rename

- Rythms must include the date/time created and modified.
- When a user has opened a rhythm, there must be two modes:
  - Read
  - Edit
- The following must be possible by mode:
| Object | Create | Read | Update | Delete | Copy | Paste |
|:---|:---|:---|:---|:---|:---|:---|
| Phrase | Edit | Edit/Read | Edit | Edit | Edit | Edit |
| Note | n/a | Edit/Read | Edit | n/a | n/a | n/a |

- New phrases will be filled with rests.

- The application must work with an Apple Pencil.
- There must be a pallete that users can select. When selected, the cursor operates as such:
  - Note
    - Clicking a cell in a measure will rotate the note from rest, tone, bass, slap
  - Accent

    - Click a cell in a measure will rotate through flams and the mute
  - Color

    - Clicking a cell in a measure will rotate the note through five colors.
- A user must be able to import and export rhythms.  The following exports must be supported:

  - Data for use in importing
  - PDF



## Constraints

- Runs on iPad without being a native app, so in practice a web app in Safari/WebKit.
  - It must run in Chrome or Safari.
- OPFS (Origin Private File System) is the user's suggested storage, not a settled choice.
- OPFS and service workers need a secure origin (HTTPS). An HTML file opened from the
  iPad Files app does not provide one, so the app's files must be served from somewhere
  at least once.
- OPFS is private to the browser: its files do not appear in the Files app, and are lost
  if the site data or installed web app is removed. Backup needs an explicit export.

- Static hosting on Github is fine.


## Acceptance criteria

From the plan approved on 2026-12-30. All are checked on the user's iPad.

- The app saves rhythms, opens offline from the Home Screen, and shares data and PDF files.
- Rhythms survive closing and reopening the app.
- The user approves how a sample rhythm looks.
- A full rhythm can be written using only the Pencil.
- A rhythm can be exported, deleted and imported back unchanged.
- The app works in Safari, in Chrome and from the Home Screen.

## Open questions

- **Q-01:** Does "not hosted" rule out static hosting of the app's files? Proposed: an
  installable, offline web app loaded once from a static HTTPS host, with no backend,
  no accounts, and all rhythms kept on the iPad.

> The proposal is accepted.
- **Q-02:** Are export/import of rhythms (Files app, AirDrop) required?
> Providing a means to import and export rythyms from the application is required.
- **Q-03:** Detailed composing requirements: strokes, notation, meters, multiple parts,
  playback and tempo. To come from the user.
> See above.
- **Q-04:** Which iPad model and iPadOS version must be supported?

> iPad Pro (12.9-inch) 5th Generatino\
> iPadOS: 27.2.1
