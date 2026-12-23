---
title: 'The student revises the sheet of a chapter with its sources'
type: feature
ticket: '11'
created: '2026-12-23'
status: built
baseline_revision: '595103eb9cccbc6ffb89f1ea8827aefcfd00578c'
route: 'full'
route_source: 'auto'
risk: 'medium'
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: ['oversized']
deferred:
  - summary: >-
      The app has no favicon, so the browser can log a 404 for `/favicon.ico` in its console.
    evidence: |-
      Seen in Chromium when a chapter address is opened; `index.html` predates this change and declares no icon.
    location: >-
      index.html
    severity: low
---

<intent-contract>

## Intent

**Traces:** E01-REQ-23, OKR-5, INV-2, INV-3, INV-4, INV-5, INV-10

**Problem:** The interface lists chapters but cannot show their sheet, so the student cannot revise in Revisio.

**Approach:** Opening a chapter shows its sheet in French: every block, the source of each element with the current slide position, complements apart, corrections with their reason, and the removal count.

## Boundaries & Constraints

**Always:** INV-2 (each course element shows its source). INV-3 (« Complément » visibly apart and labelled). INV-4 (course statement kept beside the « Correction » and its reason). INV-5 (one UI, nothing per course). INV-10 (a failed update shows the last valid version with its mark). Data validated by Zod. Text in data is plain: only `**gras**` and `` `code` `` are interpreted. `dangerouslySetInnerHTML` only for KaTeX MathML output, with `trust: false`. UI text in French. `src/ui` imports only `src/format`. CSP and no-Internet rule unchanged.

**Never:** No change to the course/chapter navigation, the data format, the generation or the server. No token score (ticket 1.12). No diagrams, quiz or cards. No new dependency. No display of quotes or slide images.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-23 | Blocks | Ready sheet with paragraph, list, table, definition, pitfall, formula | All shown; formula is MathML | Formula KaTeX refuses: its LaTeX is shown, no crash |
| E01-REQ-23 | Sources | Slide, slide-notes, student-notes sources | « diapo 4 », « notes de la diapo 4 », « notes de l'étudiant (fichier) », position read in `course.json` | Slide unknown to `course.json`: « diapo introuvable » |
| E01-REQ-23 | Retired slide | Source on a slide in `removed` | « diapo 3 (retirée du cours) », its last position | No error expected |
| E01-REQ-23 | Complement / correction | Both natures | « Complément » boxed apart; statement, its sources, « Correction » block and reason | No error expected |
| E01-REQ-23 | Removals | `ready`, `removals: 2` | « 2 élément(s) retiré(s)… » | 0 or absent: nothing |
| E01-REQ-23 | Text | `<img src=x onerror=alert(1)>`, unmatched `**` or backtick | Shown literally, no element created | No error expected |
| INV-10 | Failed update | `failed` status with a valid `notes.json` | Sheet shown with « échec de la mise à jour »; removal count said unknown | No error expected |
| E01-REQ-23 | No readable sheet | to-generate, failed without notes, unknown version or invalid file | Chapter title and its state, no sheet | No crash |
| E01-REQ-23 | Unknown address | Unknown or retired chapter | « Ce chapitre n'existe pas. » | Server unreachable: existing alert wording |

</intent-contract>

## Code Map

Paths relative to `revisio/`.

- `src/format/notes.ts` -- `notesSchema`: `sections[{title, elements}]`. Read only.
- `src/format/element.ts` -- `Block`, `Source` (`document`, `location`, `slide?` = stable slide id), natures `course` / `complement` / `correction` (`statement`, `sources`, `reason`, `block`). Read only.
- `src/format/course.ts` -- `documents[].slides[{id,position}]` and `documents[].removed[{id,position}]`. Slide ids are unique in a course: look them up across documents, since `source.document` may hold an old file name. Student-notes `source.document` is `notes/<file>`.
- `src/format/status.ts` -- `supportStatusSchema.removals`; meaningful for the shown sheet only when `state` is `ready`.
- `src/ui/library.ts` -- `read()` (absent/invalid/valid), `supportState()` (the state rules to reuse), `Fetch`, `SupportState`. Export what the chapter loader needs; `loadLibrary` behaviour unchanged.
- `src/ui/App.tsx` -- hash routing `#/<slug>`; `STATE_NAMES`, fetch with `FETCH_TIMEOUT_MS`, `useHash`. `src/ui/app.css` -- `light-dark()` colours.
- `src/generation/checks/notes.ts` -- shows the KaTeX options used at generation (`output: "mathml"`, `strict: "ignore"`). Do not import it.
- `tests/ui/library.test.ts` -- `fetchFrom` helper style. `e2e/library.spec.ts` asserts chapter `li` texts and course list texts: keep them exact.
- `e2e/fixtures/courses/systemes/` -- synthetic course; `introduction` ready (only a complement), `delais` failed with notes, `stocks` failed without, `archetypes` version 999, `boucles` to generate. Slides `a1`..`a3`, `b1`..`b3`, all present; `removed` empty.

## Tasks & Acceptance

**Execution:**
- [x] `src/ui/notes/inline.ts` -- parse text into plain, bold and code segments -- only two markers interpreted.
- [x] `src/ui/library.ts`, `src/ui/notes/chapter.ts` -- `loadChapter(fetch, slug, chapterId)`: state, document, sections with source labels, removals.
- [x] `src/ui/notes/Notes.tsx`, `src/ui/App.tsx`, `src/ui/app.css` -- route `#/<slug>/<chapter-id>`; chapter title is a link when its sheet is `ready` or `update-failed`; chapter page with link back to the course.
- [x] `tests/ui/inline.test.ts`, `tests/ui/chapter.test.ts`, `tests/ui/notes.test.ts` -- cover the matrix, including the retired slide and the `<img onerror>` negative case on rendered markup.
- [x] `e2e/fixtures/courses/systemes/`, `e2e/notes.spec.ts` -- `introduction` holds every block, a complement, a correction, sources of the three locations, `removals: 1`, an `<img onerror>` text; one journey opens it, one opens the failed update.
- [x] `README.md` -- only if it lists what the interface shows.

**Acceptance Criteria:**
- E01-REQ-23 (OKR-5): WHEN the student clicks a ready chapter of the course list, the interface shall show its sheet with a source on every course and correction element.
- E01-REQ-23: WHEN a sheet is displayed, the browser shall report no console error and request nothing outside the local server.

## Implementation Notes

- Formulas are rendered with `throwOnError` left on and caught, not with `throwOnError: false`: KaTeX's error rendering has a `style` attribute that the CSP blocks with a console error. A refused formula shows its LaTeX.
- `style` attributes of valid output (`\pmb`, `\fcolorbox`) are stripped for the same reason, so these two commands lose their visual effect.
- An unreadable `course.json` gives « Ce cours est à régénérer. » on a chapter address: the chapter cannot be known.
- The console check of `e2e/notes.spec.ts` starts after the course list has loaded, which logs a 404 for each absent file of a chapter not yet generated.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 6 findings — high 0, medium 2, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Unspaced `**` powers are read as bold and vanish — confirmed by the pattern; a marker now touches no letter or digit outside its text, with tests.
  - `[low]` `[patch]` A `**` inside a code span closes an outer bold — confirmed; the bold body skips code spans, with a test.
  - `[low]` `[reject]` `\href`, `\url` and the like render as a red command name instead of the LaTeX — real, but course formulas are unlikely to use them and the fix adds a `trust` handler beside the required `trust: false`.
  - `[low]` `[patch]` An unreadable `course.json` reports an existing chapter as nonexistent — confirmed; the page now says « Ce cours est à régénérer. », with tests.
  - `[medium]` `[patch]` « diapo N » does not say which file it belongs to — confirmed with several decks; the chapter page now shows its document.
  - `[low]` `[patch]` Design Notes name `throwOnError: false` while the code catches the error — the code is right; sentence corrected.

The implementing subagent could only be resumed in the background, so the patches were applied in the main session.

### 2026-12-23 — Review pass (follow-up)
- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `(1+r)**-n + (1+s)**-m` is read as bold and loses its powers — confirmed by the pattern; no bold marker opens after a closing bracket, with tests.
  - `[low]` `[patch]` A chapter address opened or reloaded logs console errors — confirmed by a new browser test: the chapter page no longer loads the course list, and Zod runs `jitless` because its `new Function` probe is reported by the CSP. The remaining favicon 404 predates this change and is deferred.

## Design Notes

The sheet is loaded when its chapter opens, not with the library, so a new generation shows without holding every sheet in memory. Source labels are resolved in the loader, so the components only render. Elements keep their written order; a complement is an `<aside>` in place, which keeps its context. A formula KaTeX refuses is caught and its LaTeX shown: KaTeX's error rendering has a `style` attribute the CSP blocks.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass (builds first)

## Auto Run Result

Status: built

**Summary:** opening a chapter shows its sheet: every block, each source with its current slide position, complements apart, corrections with their reason, the removal count and the failed-update mark.

**Files changed:**
- `src/ui/notes/chapter.ts`, `Notes.tsx`, `inline.ts`: loading, display, bold and code.
- `src/ui/App.tsx`, `app.css`, `library.ts`: route `#/<slug>/<chapter-id>`, links, styles, shared state reading; the list loads only outside a chapter page.
- `src/ui/zod-config.ts`, `main.tsx`: Zod without its `new Function` probe.
- `tests/ui/`, `e2e/notes.spec.ts`, `e2e/fixtures/courses/systemes/introduction/`: tests and synthetic sheet.
- `README.md`: what a chapter page shows.

**Review:** quick lens, two passes. First pass patched 2 medium, 3 low and rejected 1 low (`\href` and the like render as a red command name; unlikely in course formulas, and the fix adds a `trust` handler). Follow-up pass patched 1 medium, 1 low; deferred 1 (favicon); rejected 0.

**Follow-up review recommended:** false.

**Verification:** `npm run typecheck`, `npm run lint` clean; `npm test` 346 passed, 1 skipped (real Claude test); `npm run test:e2e` 10 passed. No real Claude call.

**Residual risks:**
- Not tried on a real generated course.
- Bold right after a closing bracket with no space, as in `)**mot**`, shows its asterisks.
- `\pmb` and `\fcolorbox` lose their visual effect: their `style` attribute is stripped for the CSP.
- The course list logs a 404 in the console for each absent file of a chapter not yet generated (predates this change).
- The build warns about a chunk over 500 kB, probably from KaTeX.
