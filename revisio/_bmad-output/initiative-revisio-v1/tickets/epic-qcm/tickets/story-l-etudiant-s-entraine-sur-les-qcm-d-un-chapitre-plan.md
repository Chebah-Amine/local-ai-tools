---
title: 'L''étudiant s''entraîne sur les QCM d''un chapitre'
type: feature
ticket: '3'
created: '2026-12-29'
status: done
baseline_revision: '8edbdede209208a7b857538f87fd39cf6f44bb83'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md'
  - '_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md'
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-23, E03-REQ-24, E03-REQ-25, E03-REQ-26, E03-REQ-27, E03-REQ-28, E03-REQ-29, E03-REQ-30, E03-REQ-31, E03-REQ-32, OKR-1, OKR-5, OKR-6

**Problem:** `generate` writes `quiz.json`, but the interface shows neither its state nor its questions.

**Approach:** A quiz screen written once, reached from the sheet: one question at a time, immediate correction with sources, a score, answers kept in `localStorage`.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13. AD-2, AD-3, AD-4, AD-6, AD-11, AD-16. Colours, fonts and durations only from `design.ts` properties. Text of the data goes through `Inline`. Light, dark, 390 px.

**Never:** Change the quiz format, the generation, the prompts or the server. Change a fixture already under `e2e/fixtures/`. Add a dependency. Call the real Claude. Cards (E04).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-23 | Address | `#/<course>/<chapter>/qcm` | question 1 of N, chapter colour | chapter without quiz: message, link back to the sheet, no console error |
| E03-REQ-24, 25, 26 | Wrong choice, question citing a correction | click | « faux », chosen and right choices marked in words, explanation, source labels of the cited elements without duplicate, « Correction »; choices locked; none of this before answering | cited id absent from the sheet, or a complement: adds no source |
| E03-REQ-27 | Last answer | N of N | « x bonne(s) réponse(s) sur N » and « Recommencer », which empties the answers and shows question 1 | No error expected |
| E03-REQ-28 | Resume | reload after k answers; all answered; `quiz.json` changed | question k+1; score; question 1 | storage unreadable, malformed or refused: the quiz works without it |
| E03-REQ-29 | Stale | `quiz.json` of another sheet, or no readable sheet | no question, state « à générer » | unknown `formatVersion`: « à régénérer » |
| E03-REQ-30 | States | `ready`, `failed`, `update-failed`, absent | « QCM : <état> » on the tile and the rail; links from the sheet only when readable | request fails: page shown without QCM line |
| E03-REQ-31 | Keyboard only | Tab, Enter, Space | focus on the verdict after answering, on the next question after « Question suivante » or « Recommencer », visible; verdict is text in a live region | No error expected |
| E03-REQ-32 | Bounds | statement 300, choices 150, explanation 300 chars, unbroken words | no horizontal overflow at 390 px; « QCM » section in `DESIGN.md` | No error expected |

</intent-contract>

## Code Map

- `src/ui/library.ts` -- `readDiagrams`: state and stale check against `notesHash`; same rule for the quiz. `chapterView` builds tile supports.
- `src/ui/notes/chapter.ts` -- `loadChapter`, `ChapterView`, `slidePlaces`, `sourceLabel`, `sheetSections` (elements already carry source labels and nature).
- `src/ui/notes/SheetScreen.tsx` -- `.sheet` + `.rail` + `.steps` + `article` layout; `.next` cards at the last section; `.info` holds support lines.
- `src/ui/App.tsx` -- `ChapterPage`; `src/ui/transition.ts` -- `parseAddress`, `stepBetween`.
- `src/ui/screens/{CourseChapters,hue,Icon,Message}.tsx` -- `SupportLine` (`quiz` already named « QCM »).
- `src/ui/notes/text.tsx` -- `Inline`, `Sources`. `src/ui/styles/sheet.css` -- rail, steps, chips, `.next`, `.diagram .flag`. `src/ui/main.tsx` -- style imports, `reduced-motion.css` last.
- `src/format/quiz.ts` -- `quizSchema`, `Quiz`. Read only.
- `src/generation/steps/quiz.ts` -- `writeQuizzes(input)`; `tests/fixtures/claude.ts` -- `fakeClaude`, `testConfig`.
- `tests/ui/design.test.ts` -- forbids literals in `src/ui`. `e2e/support.ts` -- `color`, `overflow`, `consoleErrors`. `e2e/diagrams.spec.ts` -- route overrides with a current `notesHash`.
- `e2e/library.spec.ts:24`, `e2e/phone.spec.ts:140` -- list the support lines, which gain a QCM line.

## Tasks & Acceptance

**Execution:**
- [x] `src/ui/library.ts` -- one reader for supports derived from the sheet (diagrams, quiz); add the quiz state to tiles.
- [x] `src/ui/notes/chapter.ts` -- `quizState`, and `questions` with source labels and correction flag; read the sheet with `?optional`.
- [x] `src/ui/quiz/progress.ts` -- new: load, save, clear the answers, keyed and fingerprinted.
- [x] `src/ui/quiz/QuizScreen.tsx`, `src/ui/styles/quiz.css`, `src/ui/main.tsx` -- new screen.
- [x] `src/ui/transition.ts`, `App.tsx` -- address `qcm`; sheet to quiz is a screen change.
- [x] `src/ui/notes/SheetScreen.tsx`, `styles/sheet.css` -- QCM state on the rail, link on the rail and at the end of the chapter.
- [x] `e2e/fixtures/courses/systemes/introduction/quiz.json`, `quiz.status.json` -- new: what the `quiz` step writes on a fake Claude; one question cites the correction `e8`.
- [x] `tests/ui/quiz-fixture.test.ts` -- new: the step on a fake Claude writes exactly that `quiz.json`.
- [x] `tests/ui/{chapter,library,progress}.test.ts` -- states, stale quiz, sources, stored answers.
- [x] `e2e/quiz.spec.ts`, `library.spec.ts`, `phone.spec.ts` -- matrix rows; retry assertions after an address change.
- [x] `DESIGN.md` -- « QCM » screen, address, states; drop the QCM part of the assumption that defers it.
- [x] `README.md`, `AGENTS.md` -- quiz screen; outside the `bmad:context` block, note that Playwright assertions retry after an address change.

**Acceptance Criteria:**
- E03-REQ-32: WHEN the student answers every question of the synthetic course by keyboard, in light then dark and at 390 px, the system shall show sources and score without horizontal overflow, and keep the answers after a reload.
- INV-5: The system shall render the quiz from data only, with no test of a course identity.

## Implementation Notes

- Reading the sheet with `?optional` changes its address: the route overrides of the existing end-to-end tests match `notes.json*`.
- The existing assertions on the rail lines and on `.next` at the last section include the QCM line and card.
- `tests/ui/quiz-fixture.test.ts` compares the parsed `quiz.json`: Biome formats the fixture.

## Plan Change Log

## Review Triage Log

### 2026-12-29 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` A screen reader gets only « Faux », the marked choices being disabled — the right choice is now added to the verdict as hidden text; `e2e/quiz.spec.ts` asserts it.
  - `[low]` `[reject]` Focus falls to `body` between sheet and quiz — real, but every screen change of the application does the same and Tab goes on from the top; a fix adds focus handling beyond the story.
  - `[low]` `[patch]` `DESIGN.md` listed the removals before the quiz link on the rail — table row follows the code.

## Design Notes

One loader: `loadChapter` serves both screens, so the sheet knows whether the quiz is readable.

The screen reuses the sheet layout: rail (back to the sheet, chapter title, « QCM : état »), steps, « Question n sur N », statement, four full-width buttons, then verdict, explanation, sources, « Correction » frame, « Question suivante ». No phone bar, no arrow keys. After the last answer the score and « Recommencer » replace « Question suivante »; reopening a finished quiz shows the score alone.

Stored: `localStorage["revisio:<course>:<chapter>:quiz"] = {"quiz": "<SHA-256 of the quiz.json data>", "answers": [2, 0]}`, answers in question order. Shown question after a reload: the first unanswered.

Marks: right choice filled with the chapter colour and labelled « Bonne réponse »; a wrong chosen one outlined in `bad` and labelled « Votre réponse ».

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run build` -- expected: success
- `npm run test:e2e` -- expected: all pass
- `git diff 8edbded --stat -- prompts src/format src/generation src/server` -- expected: empty

## Auto Run Result

Status: built

**Summary:** Each chapter has a quiz screen at `#/<course>/<chapter>/qcm`, reached from the sheet: one question at a time, immediate correction with sources and « Correction », a score, answers kept in `localStorage`. Tiles and rails show the quiz state.

**Files changed:**
- `src/ui/quiz/QuizScreen.tsx`, `progress.ts`, `styles/quiz.css`: screen, stored answers, style.
- `src/ui/library.ts`: one reader for diagrams and quiz; quiz state on tiles.
- `src/ui/notes/chapter.ts`: questions with sources and correction flag; sheet read with `?optional`.
- `src/ui/notes/SheetScreen.tsx`, `styles/sheet.css`: state and links to the quiz.
- `src/ui/App.tsx`, `transition.ts`, `main.tsx`: address and style import.
- `e2e/fixtures/.../introduction/quiz.json`, `quiz.status.json`: synthetic quiz.
- `tests/ui/`, `e2e/`: quiz tests; existing specs follow the QCM line, the second card and the `?optional` address.
- `DESIGN.md`, `README.md`, `AGENTS.md`: screen described, retrying assertions noted.

**Review (quick):** 2 patches applied (2 low), 0 deferred, 1 rejected: focus falls to `body` between sheet and quiz (low; same as every screen change).

**Follow-up review recommended:** no.

**Verification:** `npm run typecheck`, `npm run lint`, `npm run build` without error; `npm test` 778 passed, 1 skipped; `npm run test:e2e` 76 passed; no change under `prompts/`, `src/format/`, `src/generation/`, `src/server/`.

**Residual risks:**
- Never tried on a real course nor with a real screen reader.
- The CI (Linux, Chromium) has not run.
