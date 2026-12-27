---
title: "L'étudiant voit les schémas dans la fiche"
type: 'feature'
ticket: '4'
created: '2026-12-27'
status: built
baseline_revision: '85822d8a79261e8f221a10533cdf7ef0994d183d'
route: 'full'
route_source: 'auto'
risk: 'medium'
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md'
  - '_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md'
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-17, E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21, E02-REQ-22, INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13, OKR-4, OKR-5, OKR-6

**Problem:** `generate` writes `diagrams.json`, but the interface shows no diagram and no diagram state.

**Approach:** Each verified diagram appears in its sheet section as an `<img>` of `wrapDiagram`, in the chapter colour, light and dark, with title and sources; tiles and rail show the diagrams state.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13. Colours, fonts and durations only from `design.ts`. A sheet without diagrams keeps its content and layout; only the state line is added. Addresses, sections and navigation unchanged. The CSP opens `img-src` only. Synthetic content only.

**Never:** No change to `src/format`, `src/generation`, `prompts/` or sheet files. No inline SVG, `dangerouslySetInnerHTML`, `style` element or new dependency. No zoom or lightbox. No real generation (2.5).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-17 | Place | Diagram citing elements of two sections | Shown once, right after the last cited element in sheet order | No error expected |
| E02-REQ-17 | Several | Two diagrams with the same last element | Both, in file order | No error expected |
| E02-REQ-18 | Legend | Cited elements cite slides 4 and 5 | Title, chips « diapo 4 », « diapo 5 », each label once | No error expected |
| E02-REQ-19 | Correction | A cited element is a correction | Mention « Correction » on that diagram only | No error expected |
| E02-REQ-20 | Stale | `diagrams.json` hash differs from the sheet, or no readable sheet | No diagram, state « à générer » | No error expected |
| E02-REQ-21 | Failed | `failed`, no file | « échoué », sheet readable | No error expected |
| E02-REQ-21 | Partial | `failed`, file of the current sheet | Diagrams shown, « échec de la mise à jour » | No error expected |
| E02-REQ-21 | Unknown format | `formatVersion` 999 | « à régénérer », no diagram, sheet readable | No crash |
| E02-REQ-21 | Unusable | Fetch of a diagram file throws, or SVG without `viewBox` | Sheet shown without diagram | Never fails the page |
| INV-3 | Bad citation | Unknown element id or a complement | That diagram not shown | Silent skip |
| E02-REQ-22 | Widths | 390 px and 1280 px | No horizontal page overflow; image named by its `alt` | No error expected |
| E02-REQ-22 | Keyboard | Left, Right, Tab with a diagram in the section | Navigation unchanged, no lost focus | No error expected |

</intent-contract>

## Code Map

- `src/format/diagrams.ts` -- `diagramsSchema`, type `Diagrams`, `notesHash(notes)` (async, WebCrypto), `wrapDiagram(svg, hue 1..6, "light"|"dark")` (throws without `viewBox`). Read-only.
- `src/ui/library.ts` -- `READABLE` (notes only), `readSupport(fetch, folder, support, schema, query)`, `stateOf`, `isReadable`, `loadCourse` builds `ChapterView.supports`. Use `"?optional"` for diagram files: most chapters have none and a 404 logs a console error.
- `src/ui/notes/chapter.ts` -- `loadChapter`, `sheetSections`, `sourceLabel`, `SheetElement`; `data` is the parsed notes to hash. `rank` gives hue `(rank % 6) + 1`.
- `src/ui/notes/Notes.tsx` -- `Section`, `ElementView`, `Sources`, `Inline`.
- `src/ui/notes/SheetScreen.tsx` -- rail `.info` with `SupportLine support="notes"`; `article` renders `<Section>`.
- `src/ui/screens/CourseChapters.tsx` -- tiles map over `chapter.supports`; `SUPPORT_NAMES.diagrams` = « Schémas » exists; `hasSheet` looks at notes only.
- `src/ui/styles/sheet.css` -- `.element`, `.element .label`, `.element .sources`, phone media query at the end.
- `src/server/server.ts` -- `send` sets `Content-Security-Policy: default-src 'self'`; `tests/server/server.test.ts` asserts it.
- `tests/ui/chapter.test.ts`, `library.test.ts` -- `fetchFrom` fakes; `library.test.ts` does not strip `?optional` yet and asserts `supports` arrays.
- `e2e/support.ts` -- `element`, `serveLongSheet` (`page.route` pattern), `consoleErrors`, `overflow`, `color`. Fixture course `e2e/fixtures/courses/systemes`; chapter `introduction`.

## Tasks & Acceptance

**Execution:**
- [x] `src/ui/library.ts` -- add `readDiagrams(fetch, folder, notes | undefined)`: state and the diagrams of that sheet only (stale or no sheet with a file gives `to-generate`); a thrown fetch gives nothing instead of failing. Add the diagrams state to each chapter of the list, computed against its readable sheet.
- [x] `src/ui/notes/chapter.ts` -- chapter view gets the diagrams state; attach to the last cited element the diagrams (`id`, `title`, `alt`, source labels, `correction`, `light` and `dark` data URLs: `data:image/svg+xml;charset=utf-8,` + `encodeURIComponent`).
- [x] `src/ui/diagrams/Diagram.tsx` -- `figure` with `figcaption` (title, « Correction » label), `picture` with a `prefers-color-scheme: dark` source and an `img` with `alt`, then the sources chips.
- [x] `src/ui/notes/Notes.tsx`, `SheetScreen.tsx`, `src/ui/screens/CourseChapters.tsx` -- render diagrams after their element; « Schémas : *état* » under the sheet state in the rail.
- [x] `src/ui/styles/sheet.css` -- diagram block from tokens: full reading width, `height: auto`, rounded thin frame; « Correction » in an outlined label, not colour alone.
- [x] `src/server/server.ts`, `tests/server/server.test.ts` -- policy `default-src 'self'; img-src 'self' data:`.
- [x] `_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md` -- describe the diagram block in « Components » and « States ».
- [x] `tests/ui/chapter.test.ts`, `library.test.ts` -- every matrix row decided by data.
- [x] `e2e/diagrams.spec.ts` -- serve synthetic `diagrams.json` (hash from `notesHash`) and status by `page.route`: title, chips, « Correction », alt name, states, no overflow at 390 and 1280 px, arrows and Tab, no console or CSP error, and styles applied inside the `<img>` in light then dark (sample pixels drawn on a canvas against `design.ts` colours).

**Acceptance Criteria:**
- E02-REQ-22: WHEN a section with a diagram is shown, the interface shall fit the image to the reading width and name it by its alternative text.
- E02-REQ-17: WHEN the sheet is served with the server's policy, the interface shall show the styled diagram under its element, in light and dark.
- INV-13: WHEN the existing end-to-end journeys run, they shall pass.

## Implementation Notes

- `Inline` and `Sources` live in `src/ui/notes/text.tsx`, so that `Diagram.tsx` and `Notes.tsx` do not import each other.
- Tiles stack their state lines in `.states`. Existing journeys expect the added « Schémas » line.

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 1, false 1, maybe-false 0
- findings:
  - `[low]` `[patch]` `alt` shows `**` and backtick markers to screen readers — `plainText` in `inline.ts` strips them, with a test.
  - `[false]` `[reject]` Without a readable sheet the state is not always « à générer » — the plan asks it only for a file (`readDiagrams` task); « échoué » without file and « à régénérer » for an unknown format are their own matrix rows, and no diagram is shown in any case.

## Design Notes

- Data URL, not blob: nothing to revoke, wrapped once at load. `encodeURIComponent` also keeps spaces and commas out of `srcSet`.
- `<picture>` follows the system theme without script, as the page does.
- The list reads each sheet and diagrams file to compare hashes, so tiles and rail agree.
- A diagram scales with the column; its text gets small on a phone, accepted: revision happens on the computer.

## Verification

**Commands** (from `revisio/`):
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass
- `git diff --stat 85822d8 -- src/format src/generation prompts` -- expected: empty

## Auto Run Result

Status: built

**Summary:** each verified diagram shows in its sheet section after the last element it cites, as an `<img>` in the chapter colour, light or dark, with title, sources and « Correction » when it cites one. Stale diagrams are not shown. Tiles and rail state « Schémas ». The policy now allows `data:` images.

**Files changed:**
- `src/ui/library.ts` -- diagrams state and staleness, in the list too.
- `src/ui/notes/chapter.ts` -- placement, sources, image addresses.
- `src/ui/diagrams/Diagram.tsx` -- the diagram block.
- `src/ui/notes/text.tsx`, `inline.ts`, `Notes.tsx`, `SheetScreen.tsx`, `screens/CourseChapters.tsx` -- shared text components, plain alternative text, rendering and state lines.
- `src/ui/styles/sheet.css`, `chapters.css` -- diagram block and stacked states.
- `src/server/server.ts` -- `img-src 'self' data:`.
- `DESIGN.md` -- diagram block and states.
- `tests/`, `e2e/` -- diagram journeys and cases; existing journeys expect the « Schémas » line.

**Review findings:** 1 patch applied (low), 0 deferred. Rejected: state without a readable sheet is not always « à générer » (false: failure and unknown format have their own rows, no diagram is shown).

**Follow-up review:** not recommended (patched: high 0, medium 0, low 1).

**Verification:**
- `npm run typecheck`, `npm run lint`: exit 0.
- `npm test`: 670 passed, 1 skipped.
- `npm run test:e2e`: 59 passed, including pixel checks of the styled image under the server policy, light and dark.
- `git diff --stat 85822d8 -- src/format src/generation prompts`: empty.

**Residual risks:**
- Diagram text is very small on a phone.
- Only synthetic SVG was displayed; real diagrams come with story 5.
- Tile layout with two state lines is left to the student's OKR-6 grid.
- The list reads the sheet and the diagrams files of each chapter.

