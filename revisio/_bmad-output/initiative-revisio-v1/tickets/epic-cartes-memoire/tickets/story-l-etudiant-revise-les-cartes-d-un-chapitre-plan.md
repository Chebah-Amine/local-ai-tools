---
title: 'L''étudiant révise les cartes d''un chapitre'
type: feature
ticket: '2'
created: '2026-12-29'
status: built
baseline_revision: '676e6814e97907088666b234bc71b5648def3e2d'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: ['quick']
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

**Traces:** E04-REQ-24, E04-REQ-25, E04-REQ-26, E04-REQ-27, E04-REQ-28, E04-REQ-29, E04-REQ-30, E04-REQ-31, E04-REQ-32, E04-REQ-33, E04-REQ-34, E04-REQ-35, E04-REQ-36; OKR-1, OKR-5, OKR-6

**Problem:** `generate` writes `cards.json`, but the interface shows neither its state nor its cards.

**Approach:** A cards screen written once, reached from the sheet, sharing the quiz screen's code: flip one card at a time, judge it, see the count, replay the missed cards or all.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13. AD-2, AD-3, AD-4, AD-6, AD-11, AD-16. Colours, fonts and durations only from `design.ts` properties. Data text goes through `Inline`. Light, dark, 390 px. Quiz behaviour and its stored answers (`{quiz, answers}`) unchanged. Code shared with the quiz screen is moved, not copied.

**Never:** Change the cards format, the generation behaviour, prompts, fingerprints or server. Add a dependency. Call the real Claude. Generate or judge real cards (ticket 4.3). Dated spaced repetition, shuffling, removal count.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-24 | Address | `#/<course>/<chapter>/cartes` | « Carte 1 sur N », chapter colour | chapter without cards: « Aucune carte à afficher pour ce chapitre. », link to the sheet, no console error |
| E04-REQ-25 | Not flipped | card shown | front and « Retourner » only | No error expected |
| E04-REQ-26, 27, 28 | Flip, card citing a correction | « Retourner » | back, source labels of cited elements without duplicate, « Correction », « Je savais », « À revoir » | cited id absent or complement: adds no source |
| E04-REQ-29 | Last judgment | N of N | « x carte(s) sue(s) » and « y à revoir », counted over all cards | No error expected |
| E04-REQ-30 | Replay | series over | « Revoir les cartes à revoir » (only when y > 0) replays those alone, position counted in that series; « Revoir toutes les cartes » replays all | No error expected |
| E04-REQ-31 | Reload | mid-series or over; `cards.json` changed | same series and card, front shown; count; fresh start | storage unreadable, malformed or refused: screen works without it |
| E04-REQ-32 | Stale | `cards.json` of another sheet, or no readable sheet | no card, state « à générer » | unknown `formatVersion`: « à régénérer » |
| E04-REQ-33 | States | `ready`, `failed`, `update-failed`, absent | « Cartes : <état> » on tile and rail; links from the sheet (rail, end of chapter) only when readable | request fails: page shown without the line |
| E04-REQ-34 | Complements only | readable sheet whose elements are all complements | no « QCM » nor « Cartes » on tile and rail, no links | No error expected |
| E04-REQ-35 | Keyboard only | Tab, Enter, Space | visible focus on the back after flipping, on the next front after judging or replaying, on the result after the last card; back is in a live region | No error expected |
| E04-REQ-36 | Bounds | front 200, back 300 chars, unbroken | no horizontal overflow at 390 px, light and dark | No error expected |

</intent-contract>

## Code Map

- `src/ui/quiz/QuizScreen.tsx` -- model. To move out and share: `Steps`, the rail + main + empty-message layout, the sources + « Correction » footer (`Correction`), focus-after-render.
- `src/ui/quiz/progress.ts` (`quizHash`, `loadAnswers`, `saveAnswers`, `clearAnswers`; `tests/ui/progress.test.ts`) -- share hash and safe storage access; key `revisio:<course>:<chapter>:<support>`.
- `src/ui/styles/quiz.css` -- `.quiz h2`, `.choice`, `.proceed`, `.sources`, `.flag`, `.score`; rename to a shared class for both screens. `main.tsx` imports styles (`tests/ui/design.test.ts` checks order, literals, breakpoints).
- `src/ui/notes/chapter.ts` -- `loadChapter`, `sheetQuestions`, `origin`; add `cardsState`, `cards`.
- `src/ui/library.ts` -- `readDerived`, `chapterView`; add cards, hide quiz and cards for complements only.
- `src/generation/steps/sheet.ts` `isCitable` -- the complements-only rule; move to `src/format/notes.ts` so both sides use it (`ui` cannot import `generation`).
- `src/ui/notes/SheetScreen.tsx` -- rail `.info` lines and `.quiz-link`, end-of-chapter `.next` cards, inline steps. `styles/sheet.css`.
- `src/ui/App.tsx`, `src/ui/transition.ts` (`Address.quiz`, `stepBetween`) -- add the `cartes` address.
- `src/ui/screens/CourseChapters.tsx` -- `SupportLine` already names `cards` « Cartes ».
- `src/format/cards.ts` -- `cardsSchema`, `CARD_LIMITS`. Read only.
- `src/generation/steps/cards.ts` `writeCards`; `tests/ui/quiz-fixture.test.ts` -- fixture equality pattern; `tests/fixtures/claude.ts`.
- `e2e/quiz.spec.ts`, `support.ts` (`color`, `overflow`, `consoleErrors`, `long`, `serveLongSheet`); `library.spec.ts`, `phone.spec.ts`, `sheet.spec.ts`, `motion.spec.ts` list support lines and `.next` cards.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/notes.ts`, `src/generation/steps/sheet.ts` and its importers -- move `isCitable` -- one rule
- [x] `src/ui/progress.ts` -- shared data hash and tolerant `localStorage` read, write, remove; `quiz/progress.ts` uses it
- [x] `src/ui/cards/session.ts`, `progress.ts` -- new: pure series logic (judge, replay missed or all, counts) and its storage
- [x] `src/ui/screens/` -- shared `Steps`, derived-support screen layout, sources + « Correction » footer; `QuizScreen.tsx` and `SheetScreen.tsx` use them
- [x] `src/ui/cards/CardsScreen.tsx`, `src/ui/styles/` -- new screen; shared styles under one class
- [x] `src/ui/notes/chapter.ts`, `library.ts` -- cards state and data; complements-only rule
- [x] `src/ui/transition.ts`, `App.tsx` -- address `cartes`; sheet to cards is a screen change
- [x] `src/ui/notes/SheetScreen.tsx`, `styles/sheet.css` -- cards line, rail link, end-of-chapter card
- [x] `e2e/fixtures/courses/systemes/introduction/cards.json`, `cards.status.json` -- what the `cards` step writes on a fake Claude; one card cites the correction `e8`
- [x] `tests/ui/` -- fixture equality (same file as the quiz one), `session`, stored progress, `chapter`, `library` cases for the matrix
- [x] `e2e/cards.spec.ts`; adapt existing specs -- matrix rows; retry assertions after an address change
- [x] `DESIGN.md` -- « Cartes » section, address, states, rail link and end card, focus; drop the assumption that defers the screen
- [x] `README.md` -- cards screen

**Acceptance Criteria:**
- E04-REQ-35, E04-REQ-31: WHEN the student judges every card of the synthetic course by keyboard, in light then dark and at 390 px, the system shall show sources and count, replay the missed cards, and keep the judgments after a reload.
- E04-REQ-36: `DESIGN.md` shall describe the screen built.
- INV-5: The system shall render the cards from data only, with no test of a course identity.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### 2026-12-29 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The sheet assertions on unreadable cards could pass against the cards screen still shown — `e2e/cards.spec.ts` now first asserts « Section 1 sur 1 ».
  - `[low]` `[patch]` `quizState` and `cardsState` comments omitted the complements-only case — comments completed in `chapter.ts`.

## Design Notes

Screen: rail (« La fiche », title, « Cartes : état »), steps of the series, « Carte n sur N », front as the `h2`, « Retourner ». Flipped: front stays, back in an always-present `output` (focused), then sources, « Correction », « Je savais » and « À revoir ». No phone bar, no arrow keys. The result replaces the card; reopening a finished series shows it.

Stored `localStorage["revisio:<course>:<chapter>:cards"]`:
`{"cards": "<hash of cards.json data>", "judged": [true, false, null], "series": [0, 1, 2], "done": 2}`
`judged` is the last judgment per card, `series` the card indexes under review, `done` how many of them were judged in it.

Consolidate with the quiz screen (ticket note: « sans copie »).

The story asks for an accessibility review of the screen: check it at review.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run build` -- expected: success
- `npm run test:e2e` -- expected: all pass
- `git diff <baseline> --stat -- prompts src/server src/format/cards.ts src/generation/checks/fingerprint.ts` -- expected: empty

## Auto Run Result

Status: built

**Summary:** Each chapter has a cards screen at `#/<course>/<chapter>/cartes`, reached from the sheet: flip, judge, count, replay the missed cards or all, series kept in `localStorage`. It shares its code with the quiz screen. A sheet of complements alone shows neither quiz nor cards.

**Files changed:**
- `src/ui/cards/`: screen, series logic, stored series.
- `src/ui/progress.ts`, `src/ui/screens/{DerivedScreen,Steps,Origin,useFocusAfterRender}`: shared with the quiz; `quiz/`, `notes/SheetScreen.tsx` use them.
- `src/ui/{library,notes/chapter,App,transition,main}`: cards state, data and address.
- `src/ui/styles/derived.css` (was `quiz.css`), `sheet.css`: shared styles.
- `src/format/notes.ts`: `isCitable`, moved from `generation/steps/sheet.ts`; its importers follow.
- `e2e/`, `tests/ui/`: cards fixtures and tests; existing specs follow the cards line and the complements-only chapter.
- `DESIGN.md`, `README.md`: screen described.

**Review (quick):** 2 patches applied (2 low), 0 deferred, 0 rejected.

**Follow-up review recommended:** false.

**Verification:** after the patches, `npm run typecheck` and `npm run lint` without error; `npm test` 862 passed, 1 skipped; `npm run build` succeeds with a Vite chunk-size warning; `npm run test:e2e` 98 passed; no change under `prompts/`, `src/server/`, `src/format/cards.ts`, `checks/fingerprint.ts`.

**Residual risks:**
- Accessibility was checked by inspection and keyboard tests only, never with a screen reader. The back takes the focus and is also a `status` region, so it may be announced twice.
- Above about 70 cards per series the steps bar would overflow at 390 px; `maxCards` is 36 by default.
- Never tried on real cards (ticket 4.3).
- The CI (Linux, Chromium) has not run.
