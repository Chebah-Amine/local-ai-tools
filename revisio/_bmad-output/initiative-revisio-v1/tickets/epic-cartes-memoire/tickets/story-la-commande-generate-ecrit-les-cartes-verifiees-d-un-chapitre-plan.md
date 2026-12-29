---
title: "La commande generate écrit les cartes vérifiées d'un chapitre"
type: feature
ticket: '1'
created: '2026-12-29'
status: built
baseline_revision: 'c3faf7305805e2002b38c577c91c9f3bd00a82f5'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12, E04-REQ-13, E04-REQ-14, E04-REQ-15, E04-REQ-16, E04-REQ-17, E04-REQ-18, E04-REQ-19, E04-REQ-20, E04-REQ-21, E04-REQ-22, E04-REQ-23; OKR-1, OKR-2; INV-1 to INV-11

**Problem:** `generate` writes no flashcards, and `npm run tokens` cannot judge them.

**Approach:** Add a `cards` support derived from the verified sheet, sharing the quiz's whole cycle, then extend the token score and the documents.

## Boundaries & Constraints

**Always:** INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11. Sheet, diagrams and quiz prompts, formats and fingerprints stay byte-identical. Claude receives the verified sheet only, from an empty folder. A card carries no explanation and no source. Synthetic course and fake Claude in tests. Written content in French; code in English.

**Never:** No real Claude call. No UI, `src/server` or `DESIGN.md` change (ticket 4.2). No real generation or judging (ticket 4.3). No regeneration or rewrite of an existing `notes.json`, `diagrams.json` or `quiz.json`. No course content in any committed file.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E04-REQ-02, 03 | Full run / cards only | no `--support`; `--support cards` | Cards after quizzes; cards alone, no other call | Chapter without ready sheet, or complements only: ignored and named |
| E04-REQ-01, 04 | Input | sheet citing slides | Input `{language, chapter, maxCards, notes}` without source, quote or slide text; empty cwd; `cards.json` holds the sheet hash | No error expected |
| E04-REQ-05 | Surplus | 40 cards, `maxCards` 36 | First 36 kept and reviewed, no repair | No error expected |
| E04-REQ-06, 07, 08 | Faulty cards | unknown id, complement, no id, front 201 chars, back 301, empty side, same front (case, spaces, bold/code marks ignored) | Only faulty cards (the second of a pair) go to repair | A rewritten card matching a sound one is faulty |
| E04-REQ-09..11 | Review flags a card forever | `maxRepairs` 2 | Card removed, `removals` 1, `ready` | Review naming an unknown card: `failed` |
| E04-REQ-12 | All faulty | previous `cards.json` | `failed`, file unchanged | Counted in exit code 1 |
| E04-REQ-13 | Rerun | same inputs; `--force`; sheet changed | Skipped; regenerated; regenerated | No error expected |
| E04-REQ-14 | Claude fails | cards step | One notification counting the support | `claude-unavailable` stops the queue |
| E04-REQ-19, 20 | Score | current and stale cards | `- Cartes : N`, `  cartes : N (référence 142)`; stale = missing | Unreadable file = missing |
| E04-REQ-21 | Complements-only ready sheet | that chapter | Excluded from quiz/cards `missing` and from tier thresholds; spent tokens still counted | No error expected |

</intent-contract>

## Code Map

- `src/generation/steps/quiz.ts` -- cycle to share: `material`, `ignored`, `writeChapter`, `askChapter`, `writeQuizzes`.
- `src/generation/steps/quiz-check.ts` -- `proofread`/`repair`/`checkQuiz` to share; built on `verify.ts` (`checkAndRepair`, `applyRepairs`, `askAndRecord`), reuse as is.
- `src/generation/checks/quiz.ts` -- `textDefect`, `citationDefects` to share; `checks/notes.ts` `normalize`.
- `src/generation/steps/support.ts`, `steps/sheet.ts` -- `attempt`, `runQueue`, `readyNotes`, `isCitable`; reuse.
- `src/generation/checks/fingerprint.ts` -- `quizFingerprint` hash layout must not move.
- `src/format/quiz.ts` -- model for `src/format/cards.ts`; `supports.ts` already lists `cards`.
- `src/generation/generate.ts` -- `USAGE`, accepted supports, tallies and `claudeDown`.
- `src/generation/config.ts`, `revisio.config.json` -- `maxCards`, steps `cards`, `cardsReview`.
- `src/generation/checks/score.ts`, `steps/score.ts` -- score and report.
- `prompts/quiz*.md` -- model for the card prompts.
- `tests/fixtures/claude.ts` (`defaultAnswer`), `tests/generation/quiz.test.ts`, `score.test.ts` (writes `cards.json` as `{}`), `generate.test.ts` (rejects `--support cards`), `fingerprints.test.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `tests/generation/fingerprints.test.ts` -- freeze the quiz fingerprint beside sheet and diagrams, run it green BEFORE any `src/` change -- proves E04-REQ-18
- [x] `src/format/cards.ts` -- `CARDS_FORMAT_VERSION` 1, limits 200/300, answer, review (`{card, reason}`), repair (`{id, card}`) and file schemas; fields `front`, `back`, `elements`; ids `c1`… -- E04-REQ-01
- [x] `src/generation/checks/citations.ts` (or equivalent), `checks/cards.ts` -- shared text and citation checks; card defects, duplicates -- E04-REQ-06..08
- [x] `src/generation/steps/derived.ts`, `derived-check.ts` -- one generic chapter cycle and check loop; `quiz.ts`, `quiz-check.ts` become descriptions of it; `steps/cards.ts` the other -- E04-REQ-17
- [x] `src/generation/checks/fingerprint.ts` -- `cardsFingerprint`, same layout as quiz, one shared helper -- E04-REQ-13
- [x] `prompts/cards.md`, `cards-review.md`, `cards-repair.md` -- rules: one notion per card; front a precise question or term, understandable alone, not giving the answer; short back that answers without copying the sheet; understand and distinguish before reciting; no duplicate or filler; nothing invented; reread each card; cover important notions within `maxCards` (no number written); review returns defects only -- E04-REQ-09, 15
- [x] `src/generation/config.ts`, `revisio.config.json` -- `maxCards` default 36; `cards` sonnet medium, `cardsReview` opus medium -- E04-REQ-05, 16
- [x] `src/generation/generate.ts` -- cards after quizzes, `--support cards`, tally line `Cartes : …`, stop when Claude is down -- E04-REQ-02, 03, 14
- [x] `src/generation/checks/score.ts`, `steps/score.ts` -- cards schema, stale cards missing, card count against 142, complements-only chapters -- E04-REQ-19..21
- [x] `tests/generation/cards.test.ts`, `score.test.ts`, `quiz.test.ts`, `generate.test.ts`, `tests/fixtures/claude.ts` -- cover the matrix; adapt full-run expectations
- [x] `_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md` -- row « Modèle et effort, par étape »: `opus`/`medium`, except quiz and cards written with `sonnet`, reviewed with `opus` -- E04-REQ-22
- [x] `_bmad-output/initiative-revisio-v1/deferred-work.md` -- section listing the still-open findings named in Design Notes -- E04-REQ-23

**Acceptance Criteria:**
- E04-REQ-16: The configuration shall write cards with `sonnet` and review them with `opus`, effort `medium`.
- E04-REQ-18: WHEN the change is complete, `git diff` shall be empty on sheet, diagrams and quiz prompts and `src/format/{notes,diagrams,quiz}.ts`, and the frozen fingerprints shall pass.
- E04-REQ-02: WHEN `npm run generate -- <synthetic course> --support cards` runs with a fake Claude, Revisio shall write `cards.json` and its status with no other call, and `tokens` shall show the cards in the score.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### 2026-12-29 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[reject]` Repair call does not see the sound cards' fronts — a second collision after a duplicate repair is unlikely, the card is then removed (AD-7); the fix changes what each repair sends and costs tokens (OKR-2). Same cycle as the quiz.
  - `[low]` `[reject]` Re-review of repaired cards cannot spot a reworded duplicate of an accepted card — E04-REQ-08 defines a duplicate by its front, which the code checks; needs a rewritten card to restate another, and the fix adds input to the review.
  - `[low]` `[reject]` A course made of complements only reads « aucun chapitre » — such a course is unlikely and a distinct message needs a new branch.
  - `[medium]` `[patch]` AD-10 did not say complements-only chapters leave the thresholds — added to the « Seuils » rule of the architecture spine.
  - `[low]` `[patch]` Deferred work recorded `maxCards` and omitted removals for the quiz only — both entries now cover cards.

## Design Notes

Consolidate, do not copy: a support description (name, labels, prompts, answer schemas, item key, defects function, limit, file body, version) feeds one cycle. Card log lines mirror the quiz ones (« Cartes ignorées : [id], … », « Cartes déjà à jour : [id] », « Cartes écrites : content/… »). Quiz messages stay unchanged.

Deferred-work content (verified against the code on 2026-12-29; sources `.autopilot/review-E02.md`, `review-E03.md`, git-ignored; write in English like the file, no course content, do not copy the history note at the end of the E03 report):
- E02: `adapters/edge.ts` any launch failure reads "Edge required"; `checks/diagrams.ts` text leaving its box and shapes outside the frame unchecked; `steps/diagrams.ts` a partial version may be replaced by a poorer one; tally omits ignored chapters; `diagram-check.ts` empty or unknown repair costs a round silently; `diagramsAnswerSchema` 0 or too many diagrams fails without repair; `ui/library.ts` first partial publication shows as failed update, complements-only chapter stays "to generate"; `ui/notes/chapter.ts` dropped diagram leaves no trace; `sheet.css` diagram text near 8 px at 390 px; `ui/notes/inline.ts` `x **n**m` read as bold; `prompts/diagrams-review.md` silent on complements drawn without citation.
- E03: `maxQuestions` outside fingerprint; `prompts/quiz.md` hardcodes 12 to 18; "QCM écrit" line omits removals; letter/rank references checked in explanation only; that regex misses some forms and rejects « l'option A du contrat »; choices differing by case only judged identical; no duplicate-question check; Claude text printed unfiltered and unbounded (`quiz-check`, `support.ts`).
- Closed, not listed: diagrams file size, unfrozen quiz fingerprint, complements-only chapter blocking the score.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: clean
- `npm test` -- expected: all pass
- `npm run build` -- expected: success
- `git diff --stat <baseline> -- prompts/notes.md prompts/quiz*.md prompts/diagrams*.md src/format/notes.ts src/format/diagrams.ts src/format/quiz.ts` -- expected: empty

## Auto Run Result

Status: built

**Summary:** `generate` writes checked and reviewed flashcards (`cards.json`) for each chapter with a ready sheet, through one cycle shared with the quiz; `npm run tokens` counts and judges them.

**Files changed:**
- `src/format/cards.ts` -- card schemas and limits.
- `src/generation/steps/derived.ts`, `derived-check.ts` -- shared cycle of quiz and cards (replaces `quiz-check.ts`).
- `src/generation/steps/quiz.ts`, `cards.ts` -- descriptions of the two supports.
- `src/generation/checks/citations.ts`, `cards.ts`, `quiz.ts` -- shared and per-support checks.
- `src/generation/checks/fingerprint.ts` -- cards fingerprint, quiz layout unchanged.
- `src/generation/generate.ts`, `config.ts`, `revisio.config.json` -- `--support cards`, `maxCards`, card steps.
- `src/generation/checks/score.ts`, `steps/score.ts` -- card score, stale cards, complements-only chapters.
- `prompts/cards.md`, `cards-review.md`, `cards-repair.md` -- card prompts.
- `tests/` -- new `cards.test.ts`, frozen quiz fingerprint, adapted full runs and score.
- `README.md`, architecture spine, `deferred-work.md` -- documents.

**Review:** quick lens, 5 findings. Patched: 2 (medium 1, low 1). Deferred: 0. Rejected: 3 low, reasons in the triage log.

**Follow-up review recommended:** false.

**Verification:** `npm run typecheck` and `npm run lint` clean; `npm test` 826 passed, 1 skipped; `npm run build` succeeds with a Vite chunk-size warning; `git diff` from the baseline is empty on sheet, diagrams and quiz prompts and formats.

**Residual risks:**
- The card prompts have never run against the real Claude (ticket 4.3).
- `npm run test:e2e` was not run; `src/ui` and `src/server` are unchanged.
