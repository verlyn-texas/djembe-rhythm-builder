# Plan: Initial build of the Djembe Rhythm Builder

- **Date:** 2026-12-30
- **Status:** In progress (built; awaiting checks on the iPad)
- **Related requirements:** all of `requirements/main_requirements.md`

## Goal

An offline web app, added to the iPad's Home Screen, for writing djembe rhythms with a
Pencil or finger, reading them back, and exporting them as data or PDF.

## Questions for you

Each has a default. Any you leave blank will be built as the default.

### These change the design

**Q1. How many notes are in a measure?**
I read the requirements as 4 notes per measure in 4-time and 3 in 3-time. A phrase of 4
measures is then 16 or 12 notes, which fits on one line. The other reading is a full bar
per measure (16 or 12 notes), which makes a phrase 64 or 48 notes over four lines.
*Default: 4 and 3 notes per measure.*

> Answer: Default

**Q2. Can the time signature change after a rhythm is created?**
Going from 4-time to 3-time would have to discard a note from every measure.
*Default: chosen when the rhythm is created, then fixed.*

> Answer: Default

**Q3. Do bass and slap have the same three flams as tone?**
The requirements list flams only for tone.
*Default: yes. Any of T, B or X can precede any of T, B or X, giving nine flams.*

> Answer: Yes.

**Q4. Can one note be both a flam and muted?**
*Default: no. The accent tool cycles: none → T flam → B flam → X flam → muted → none.*

> Answer: Default.

**Q5. How do sections, groups and phrases fit together?**
*Default:*
- *A rhythm is an ordered list of sections. A new rhythm starts with one unnamed section.*
- *A section holds phrases and groups. A group holds phrases and other groups.*
- *A group cannot span two sections. Sections do not have a repeat count.*

> Answer: Default

**Q6. Can the GitHub repository be public?**
On a free GitHub account, GitHub Pages needs a public repository. The app's address is
publicly reachable either way. Your rhythms are never in the repository or on the site.
*Default: public repository. Nothing is published until you confirm this one.*

> Answer: Default

### Smaller details

**Q7. Which way does the mute curve bend?** *Default: an arch, ends pointing down (⌢).*

> Answer: Default

**Q8. What are the five colors, and do they mean anything?**
*Default: black (the starting color), red, blue, green and orange, applied to the letter,
with no built-in meaning.*

> Answer: The system should allow dark-mode so colors should chosen that work in both.  They have no specific meaning.

**Q9. Does "×4" mean played four times in total?** *Default: yes, and ×1 is not shown.*

> Answer: Default

**Q10. What paper size should the PDF use?** *Default: US Letter, portrait.*

> Answer: There should be two options: US Letter portrait and landscape.

## Suggestions beyond the requirements

I would include the first four in this build. Strike any you don't want.

1. **Undo and redo.** Tools that cycle on tap make it easy to overshoot.
> Agree

1. **Reordering** phrases, groups and sections. The requirements cover create, copy and
   delete, but not moving.
> Moving should be supported.  Dragging within group, across groups, and across sections is desired.

1. **Export all** rhythms to one backup file, because the iPad's copy is the only copy.
> Agree.

1. **Autosave**, so there is no Save button to forget.
> Agree.

1. *Later, if wanted:* a "stamp" tool that places a chosen note directly. Slap takes three
   taps from a rest with the cycling tool.
> Let's do this now.

## Approach

### Screens

**Rhythm list:** name, time signature, created and modified dates. Actions: add, open,
rename, copy, delete (with confirmation), import, export.

**Rhythm, Read mode:** the notation only; taps change nothing.

**Rhythm, Edit mode:** the same layout plus the tool palette and phrase controls.

```
 ‹ Rhythms    Kuku   4-time                    [ Read | Edit ]   ↶ ↷   Export
 Tool:  [ Note ]  [ Accent ]  [ Color ]

 INTRO
   Call                | X - X X | - X - X | X - T T | X - - - |

 ACCOMPANIMENT
 ┌ Part 1              | B - - X | - - T T | B - - X | - - T T |   ×2
 │ ┌ Part 2            | B - T T | - - X - | B - T T | - - X - |
 │ └                                                               ×3
 └                                                                 ×4
```

(The notes are placeholders, not a real arrangement.)

### Editing behavior

- **Note tool:** rest → tone → bass → slap → rest.
- **Accent tool:** cycles as in Q4. It does nothing on a rest.
- An accent is kept when the note changes, and removed when the note becomes a rest.
- **Color tool:** cycles the five colors.
- **Phrases:** a new phrase is all rests. Paste inserts an independent copy after the
  selected phrase, and works between rhythms with the same time signature.
- **Groups:** select neighboring phrases or groups, then tap Group and set the repeat
  count. Ungroup keeps the contents.
- Sections and groups can be created, changed and deleted in Edit mode only.
- Pencil and finger both tap to edit and drag to scroll.

### Technology

| Area | Choice | Why |
|:---|:---|:---|
| Language and UI | TypeScript, React, Vite | Widely known; builds to plain static files |
| Offline use | Service worker (`vite-plugin-pwa`) | Runs without a connection after first load |
| Storage | OPFS, one JSON file per rhythm | Your suggestion, and it fits small documents well |
| PDF | Generated in the app with jsPDF | Works offline; consistent layout in either browser |
| Hosting | GitHub Pages, deployed by GitHub Actions | You approved static GitHub hosting |
| Tests | Vitest; Playwright using WebKit | Logic tests, plus an approximation of Safari |

Storage sits behind a small interface, so moving to IndexedDB would not affect the rest
of the app.

### Data model

```
Rhythm   { schemaVersion, id, name, time: 3 | 4, createdAt, modifiedAt, sections[] }
Section  { id, name, items: (Phrase | Group)[] }
Group    { id, repeat, items: (Phrase | Group)[] }
Phrase   { id, name, repeat, measures: Note[][] }          always 4 measures
Note     { stroke: rest | T | B | X, accent: none | flamT | flamB | flamX | muted, color }
```

`schemaVersion` lets later versions of the app open older rhythms and exports.

### Import and export

- Data exports are `.json` files, for one rhythm or all of them.
- Export opens the iPad share sheet (Save to Files, AirDrop), with a normal download as
  the fallback.
- Import checks the file before saving anything and never overwrites. If the rhythm
  already exists, it is added as a separate copy.
- The PDF shows names, sections, repeats, group brackets, accents and colors. A phrase is
  never split across pages.

## Steps

Each step ends with something you can try.

1. [ ] **Prove the platform on your iPad.** Set up the project and publish a bare test
   page that saves to OPFS, opens offline from the Home Screen, and shares a JSON and a PDF
   file. *Done when all four work on your iPad.* Needs Q6.
2. [ ] **Data model and storage.** Editing operations, validation, undo, load and save.
   *Done when unit tests pass, including nested groups and malformed imports.*
3. [ ] **Rhythm list.** Add, open, rename, copy, delete, dates.
   *Done when rhythms survive closing and reopening the app.*
4. [ ] **Notation and Read mode.** Notes, flams, mutes, colors, repeats, nested groups.
   *Done when you approve how a sample rhythm looks on the iPad.*
5. [ ] **Edit mode.** Palette, phrase operations, sections, groups, reordering, autosave.
   *Done when you can write a full rhythm using only the Pencil.*
6. [ ] **Import, export and PDF.**
   *Done when a rhythm is exported, deleted and imported back unchanged.*
7. [ ] **Acceptance pass on the iPad**, in Safari, in Chrome and from the Home Screen.

Proposed acceptance criteria are the "done when" lines above. Once you approve them I will
copy them into the requirements, which currently say TBD.

## Risks

- **Each way of opening the app has its own storage.** Safari, Chrome and the Home Screen
  app do not see each other's rhythms. Pick one, ideally the Home Screen app; use export
  and import to move between them.
- **Rhythms can be lost.** Deleting the app or its site data deletes them. Safari can also
  clear data for sites left unused, which is another reason to use the Home Screen app.
  The app will request persistent storage, but regular exports are the real protection.
- **Desktop tests cannot prove iPad behavior.** Pencil, share sheet, offline use and OPFS
  need checking on your iPad, so step 1 comes first.

## Outcome

Approved by the user on 2026-12-30 with the answers above. Built the same day.

Changes from the plan:

- The whole app was built before the iPad check in step 1, so the published app itself is
  the test. Storage is behind `RhythmStore` in case OPFS fails on the device.
- The stamp tool was moved into this build. It stamps a note and an accent, and keeps the
  color already on the cell.
- Dragging moves one phrase, group or section at a time, by its handle.

Steps 1–6 are built and covered by automated tests, but every step stays unticked until
its "done when" check has been made on the iPad.
