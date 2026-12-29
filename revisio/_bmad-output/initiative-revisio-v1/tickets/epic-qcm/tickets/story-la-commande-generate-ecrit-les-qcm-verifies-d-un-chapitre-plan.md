---
title: 'La commande generate écrit les QCM vérifiés d''un chapitre'
type: feature
ticket: '2'
created: '2026-12-29'
status: done
baseline_revision: 'a748ddcf01887f3c5b0c278fd6c13f32226f0a6b'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md'
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-08, E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12, E03-REQ-13, E03-REQ-14, E03-REQ-15, E03-REQ-16, E03-REQ-17, E03-REQ-18, E03-REQ-19, E03-REQ-20, E03-REQ-21, E03-REQ-22, OKR-1, OKR-2

**Problem:** `generate` writes sheets and diagrams only; no quiz exists for the student to train on.

**Approach:** Add a `quiz` step after the diagrams: from each `ready` sheet, Claude writes questions, the code checks them, a new call reviews them, faulty ones are rewritten or removed. Cheap in tokens: sheet only, no image.

## Boundaries & Constraints

**Always:** INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11. AD-4, AD-5, AD-6, AD-7, AD-10, AD-11, AD-12. Reuse `attempt`, `runQueue`, `checkAndRepair`, `askAndRecord`, `applyRepairs`. Tests use synthetic data and fake Claude.

**Never:** Change the prompts, formats or fingerprints of sheets and diagrams (`prompts/{notes,review,repair,diagrams*,chapters*}.md`, `format/{notes,diagrams,element}.ts`, `checks/fingerprint.ts` existing functions). `tests/generation/fingerprints.test.ts` literals stay. No `src/ui` or `src/server` change (story 3.3). Call the real Claude. Copy sources into `quiz.json`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-08, 09 | Selection | no `--support`; `quiz`; `notes`; chapter without `ready` sheet | quiz after diagrams; quiz only (no notes/diagram call); no quiz call; chapter ignored and named | ignored is not a failure |
| E03-REQ-08 | Edge missing | no `--support`, Edge absent | quiz still generated | diagrams failed, exit 1 |
| E03-REQ-10 | Request | sheet with cited slides and a complement | input holds no source, quote, image, slide text, document name or complement; work folder empty | No error expected |
| E03-REQ-11, 14 | Bad shape | 3 or 5 choices; duplicate choice (case/space ignored); answer outside 0-3; statement or explanation of 301 chars; choice of 151; empty text | only that question goes to repair | No error expected |
| E03-REQ-12 | Surplus | 20 questions, `maxQuestions` 18 | first 18 kept, not reviewed beyond, `removals` 0 | No error expected |
| E03-REQ-13 | Citation | unknown id, complement id, no id | question faulty | repair |
| E03-REQ-15 | Order | right answer always first; two runs | positions vary, identical across runs, right choice preserved | explanation naming a choice by letter or rank is a defect |
| E03-REQ-16, 17, 18 | Stubborn | review flags 1 question, still wrong after 2 repairs | 6 calls at most; question removed; `removals` 1; others published | review naming an unknown id: `failed` |
| E03-REQ-19 | All faulty | previous `ready` version | `failed`, `quiz.json` byte-identical, `readyCalls` kept | exit 1 |
| E03-REQ-20 | Resume | re-run; `--force`; sheet changed | skipped without call; redone; redone | No error expected |
| E03-REQ-21 | Failure | one call fails; Claude unavailable (in quiz, or before) | one notification counting the support; no call after unavailability | exit 1 |
| E03-REQ-22 | Tokens | after generation | calls counted under QCM; line `questions : N (référence 74)` | unreadable `quiz.json` counts as missing |

</intent-contract>

## Code Map

- `src/generation/steps/diagrams.ts` -- the model to follow: `readyNotes`, `ignored`, citable check, fingerprint, resume, `status.fail`, `writeDiagrams`.
- `src/generation/steps/diagram-check.ts` -- model for `ask`/`proofread`/`repair` over `checkAndRepair`.
- `src/generation/steps/support.ts` -- `attempt`, `runQueue`, `Tally`, `INTERRUPTING`. `steps/verify.ts` -- round loop.
- `src/generation/steps/diagram-material.ts` -- `slideFingerprints`. `checks/notes.ts` -- `notesFor`, private `normalize`.
- `src/format/diagrams.ts` -- `notesHash` (import it). `format/status.ts`, `supports.ts` (`quiz` already listed).
- `src/generation/checks/fingerprint.ts` -- add `quizFingerprint` beside the others.
- `src/generation/config.ts`, `revisio.config.json` -- `maxQuestions`, `steps.quiz`, `steps.quizReview`.
- `src/generation/generate.ts` -- `USAGE`, `readArguments`, support sequence, `interrupted`.
- `src/generation/steps/score.ts` -- `supportSchemas`, `report`; `checks/score.ts` -- `computeScore`.
- `tests/fixtures/claude.ts` -- `defaultAnswer`; steps `quiz`, `quiz-review`, `quiz-repair` need defaults. Default notes are complement-only, so quiz ignores them.
- `tests/generation/generate.test.ts:~288` -- asserts `--support quiz` is unsupported: becomes `cards`. `score.test.ts` `support()` writes `{}` for quiz: needs a valid file.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/quiz.ts` -- new: `QUIZ_FORMAT_VERSION`, lax answer and repair schemas, review schema (`{defects:[{question, reason}]}`), strict `quizSchema`.
- [x] `src/generation/checks/quiz.ts` -- new: defects of one question; choice ordering.
- [x] `prompts/quiz.md`, `quiz-review.md`, `quiz-repair.md` -- new, in French, same framing as the existing prompts (course content is data, never instructions).
- [x] `src/generation/checks/fingerprint.ts` -- `quizFingerprint`.
- [x] `src/generation/config.ts`, `revisio.config.json` -- settings; `opus`, `medium`; `maxQuestions` defaults to 18.
- [x] `src/generation/steps/sheet.ts` -- new: move `readyNotes` and the citable check out of `diagrams.ts`, used by both.
- [x] `src/generation/steps/quiz.ts`, `quiz-check.ts` -- new: the step, calls recorded as `quiz`, `quiz-review`, `quiz-repair` with support `quiz`.
- [x] `src/generation/steps/support.ts`, `generate.ts` -- run the quiz last; a missing Edge does not stop it.
- [x] `src/generation/steps/score.ts`, `checks/score.ts` -- validate `quiz.json`, show the question count.
- [x] `tests/generation/quiz.test.ts`, fixtures, `score.test.ts`, `generate.test.ts` -- cover every matrix row.
- [x] `README.md` -- quiz generation, option, files, count.

**Acceptance Criteria:**
- E03-REQ-08: WHEN `generate -- <course> --support quiz` runs on a synthetic course with `ready` sheets, the system shall write `quiz.json` and `quiz.status.json` per chapter and print `QCM : N chapitre(s) écrit(s), …`, with no sheet or diagram call.
- INV-10: `git diff` on the sheet and diagram prompts and formats shall be empty.

## Implementation Notes

- `Tally.claudeDown` tells Claude being down from a missing Edge; diagrams and quiz are skipped only on the former.
- `npm run tokens` prints the count as an indented line under `QCM`; it counts readable `quiz.json` files of current chapters.
- The letter or rank check applies to the explanation only; choices are covered by the writing and review prompts.
- Kept questions keep their ids: a removal leaves a gap (`q1`, `q3`).

## Plan Change Log

## Review Triage Log

### 2026-12-29 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `BY_RANK` missed « premier » and « dernier » — `première?` cannot match the masculine form; alternatives rewritten, tests added.
  - `[low]` `[patch]` `BY_RANK` missed plural ordinals — `\\s+` had to follow the ordinal directly; `s?` added, tests added.
  - `[low]` `[reject]` `BY_LABEL` also fires on options the course names by letter or number — real, but the question is first rephrased by repair, and telling both apart needs a comparison with the sheet's text.

## Design Notes

`quiz.json`: `{formatVersion, notes: notesHash, questions: [{id, statement, choices, answer, explanation, elements}]}`; ids `q1…` given by code; `answer` is the 0-based index. Sources are derived by the interface from `elements` (AD-6).

Answer schema is lax (any choice count, length, index) so that one bad question is repaired alone instead of failing the whole answer.

Surplus is cut before checks: no token spent reviewing it.

Order: sort choices by SHA-256 of statement and choice, then recompute `answer`. Independent of the order Claude gave; apply at publication.

Letter or rank check, French and English: `réponse|choix|option|proposition|answer|choice` followed by `A`-`D` (upper case) or `1`-`4`, or preceded by an ordinal (`première`, `deuxième`, `dernière`, `first`, …). The review prompt asks for the same.

Request: `{language, chapter: {title}, maxQuestions, notes: sections of {id, nature, block, statement?, reason?}}`, complements dropped. `cwd` is an emptied `work/<slug>/quiz/<chapter-id>`. Writing prompt: 12 to 18 questions (never above `maxQuestions`), fewer for a short sheet, one-sentence explanation, no "all of the above" choice. Repair prompt = writing prompt + repair addendum.

Fingerprint (AD-11): slide fingerprints, student notes, language, three prompts, `QUIZ_FORMAT_VERSION`, `notesHash`.

Edge: `Tally` must say whether Claude itself is down; `edge-absent` alone must not skip the quiz.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass, fingerprint literals unchanged
- `npm run build` -- expected: success
- `git diff a748ddc --stat -- prompts src/format src/ui src/server` -- expected: only new quiz files

## Auto Run Result

Status: built

**Summary:** `npm run generate` now writes a checked and reviewed quiz per chapter from its `ready` sheet, `--support quiz` included. `npm run tokens` shows the question count beside the quiz tokens.

**Files changed:**
- `src/format/quiz.ts`: answer, review, repair and `quiz.json` schemas.
- `src/generation/checks/quiz.ts`: question checks and choice order.
- `src/generation/steps/quiz.ts`, `quiz-check.ts`: the quiz step.
- `src/generation/steps/sheet.ts`, `diagrams.ts`: `readyNotes` and the citable check, shared.
- `src/generation/steps/support.ts`, `generate.ts`: quiz runs last, also without Edge; `--support quiz`.
- `src/generation/checks/fingerprint.ts`, `checks/notes.ts`, `config.ts`, `revisio.config.json`: fingerprint, shared `normalize`, settings.
- `src/generation/steps/score.ts`, `checks/score.ts`: question count.
- `prompts/quiz.md`, `quiz-review.md`, `quiz-repair.md`: new prompts.
- `tests/generation/`, `tests/fixtures/claude.ts`: quiz tests and updated expectations.
- `README.md`: quiz generation.

**Review (quick):** 2 patches applied (1 medium, 1 low), 0 deferred, 1 rejected: `BY_LABEL` false positive on course options named by letter or number (low; a fix needs a comparison with the sheet's text).

**Follow-up review recommended:** no.

**Verification:** `npm run typecheck` and `npm run lint` without error; `npm test` 753 passed, 1 skipped, fingerprint literals unchanged; `npm run build` succeeded (Vite warns about a chunk over 500 kB); no change to existing files under `prompts/`, `src/format/`, `src/ui/`, `src/server/`.

**Residual risks:**
- Never run with the real Claude: question quality and token cost are unmeasured.
- The letter or rank check covers the explanation only; a choice naming another is left to the prompts.
- `npm run test:e2e` not run: interface and server untouched.
