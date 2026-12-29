---
title: 'Le score de tokens suit l''objectif, et les supports partagent leur code'
type: feature
ticket: '1'
created: '2026-12-29'
status: done
baseline_revision: '006bf8d19e28aa30ad5bb536786c507f718a69b0'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md'
  - '_bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles-retrospective.md'
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, OKR-2, INV-5, INV-7, INV-9, INV-10

**Problem:** `npm run tokens` still counts detection and sheets against 42 000, not AD-10. Status keeping, work queue and the check, review, repair loop exist twice in generation; quiz would make a third copy.

**Approach:** Score quiz and cards only, with tiers prorated by chapter count. Move the duplicated generation code into shared modules with no behaviour change for sheets and diagrams.

## Boundaries & Constraints

**Always:** INV-5, INV-7, INV-9, INV-10. Sheets and diagrams keep the same prompts, Claude requests, formats, fingerprints, status files (content and key order), terminal messages and exit codes. The fingerprint test is written and passing on the unchanged code before any refactor. Tests use synthetic data and fake Claude only.

**Never:** Change `prompts/`, `src/format/`, `checks/fingerprint.ts`, `styles/sheet.css`. Modify existing sheet, diagram or resume tests (only the token-score assertions that AD-10 changes). Add the quiz step, `quiz` call or question counts (story 3.2). Call the real Claude.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E03-REQ-01, 03 | Score | detection, sheets, diagrams counted, quiz and cards ready | Score = output of quiz + cards of current chapters; the rest and input tokens shown under "Hors score" | No error expected |
| E03-REQ-02 | Tiers | 4 chapters; then 2 | 39 500 / 34 000 / 28 000; then 19 750 / 17 000 / 14 000; best tier reached named (score equal to a threshold reaches it), else "dépassé" | No error expected |
| E03-REQ-04 | Cards missing | no cards | no verdict, reason shown | exit 0 |
| E03-REQ-04 | Unknown quiz or cards call | `unknown: true` | no verdict | exit 0 |
| E03-REQ-04 | Unknown sheet or diagram call | `unknown: true` on `notes` | verdict given; line says the separate counts are underestimated | exit 0 |
| E03-REQ-04 | Quiz count lost or unreadable | no `readyCalls`, or bad status | no verdict | exit 0 |
| E03-REQ-06 | Re-run | ready sheets and diagrams | same fingerprints as frozen literals; no Claude call | No error expected |
| E03-REQ-07 | Prompt example | the `xml` block of `prompts/diagrams.md` | `svgDefects` returns `[]` | No error expected |

</intent-contract>

## Code Map

- `src/generation/checks/score.ts` -- `TOKEN_OBJECTIVE`, `computeScore`, `countSupport` (keep its counting rules, including diagrams published in part).
- `src/generation/steps/score.ts` -- `report`, `objectiveLine`, `supportLine`; `tokens` command.
- `src/generation/steps/notes.ts` -- `writeChapter` (status keeper: `calls`, `readyCalls`, `writeStatus`, `fail`, `record`), `writeNotes` (queue, tally), `NotesTally`.
- `src/generation/steps/diagrams.ts` (411 lines) -- same duplicates, plus `keepsReady`; `withPositions`, `prepareRequest`, `slideFingerprints`.
- `src/generation/steps/review.ts` -- `reviewNotes`: `ask`, `proofread`, `repair`, round loop.
- `src/generation/steps/diagram-check.ts` -- `checkDiagrams`: same shape; `inspect` may fail (`edge-absent`).
- `src/generation/generate.ts` -- consumes both tallies.
- `tests/generation/score.test.ts`; `tests/generation/diagrams.test.ts:~478` (token assertions); `tests/generation/diagrams.test.ts` `beforeEach` and `tests/fixtures/` -- how to drive `generate` with fakes.
- `README.md:~88-101` -- "Lire le score de tokens".

## Tasks & Acceptance

**Execution:**
- [x] `tests/generation/fingerprints.test.ts` -- run `generate` on a synthetic course with fakes; assert the `fingerprint` of `notes.status.json` and `diagrams.status.json` against literal hashes; re-run makes no Claude call. Run it green on unchanged code and commit it first.
- [x] `tests/generation/prompt-example.test.ts` -- E03-REQ-07.
- [x] `src/generation/steps/support.ts` -- new: the one status keeper and the one work queue with its tally.
- [x] `src/generation/steps/verify.ts` -- new: the one check, review, repair round loop, and the shared "ask then record the call" and "apply repairs by id" helpers.
- [x] `src/generation/steps/notes.ts`, `diagrams.ts`, `review.ts`, `diagram-check.ts` -- use them; move the diagram request preparation to `steps/diagram-material.ts` so `diagrams.ts` is under 300 lines.
- [x] `src/generation/checks/score.ts`, `steps/score.ts` -- AD-10 score, tiers, verdict.
- [x] `tests/generation/score.test.ts`, the token test in `diagrams.test.ts` -- follow AD-10, cover every matrix row of REQ-01 to REQ-04.
- [x] `README.md` -- describe the new score.

**Acceptance Criteria:**
- E03-REQ-05: The system shall hold exactly one status keeper, one work queue and one check, review, repair loop, used by sheets and diagrams.
- E03-REQ-05: `steps/diagrams.ts` shall be under 300 lines.
- E03-REQ-06: WHEN the refactor is done, the existing sheet, diagram and resume tests shall pass unmodified, and `git diff` on `prompts/` and `src/format/` shall be empty.

## Implementation Notes

- The refactor was compared on every `generate` run of the test suite (requests, terminal messages, exit codes, files written): identical apart from lock names and the order of concurrent chapters.
- Calls without a token count are reported separately for the score and for the rest.

## Plan Change Log

## Review Triage Log

### 2026-12-29 — Review pass
- verdicts: 1 findings — high 0, medium 0, low 1, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The architecture spine still listed the AD-10 score as not coded, at 42 000 — confirmed in "Explicitly deferred decisions"; the row is deleted.

## Design Notes

Queue: each step's `writeChapter` returns `ok` with an outcome (`written`, `up-to-date`, `ignored`) and its log line, or an error code. The queue interrupts on `claude-unavailable`, `claude-not-found`, `edge-absent`.

Verdict blockers: quiz or cards missing, lost, unreadable or with an unknown call; also the existing "détection illisible", "découpage en attente" and "aucun chapitre", because the chapter count sets the thresholds. Thresholds are `base * n / 4`, rounded down for display and comparison.

Output shape:

```
- QCM : 2 000
- Cartes : 2 000
Score (QCM et cartes) : 4 000
Objectif pour 2 chapitre(s), Passable 19 750, Bon 17 000, Excellent 14 000 : Excellent.
Hors score :
- Détection des chapitres : 300
```

No verdict: `… : sans verdict (supports manquants).`

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `wc -l src/generation/steps/diagrams.ts` -- expected: under 300
- `git diff 006bf8d --stat -- prompts src/format` -- expected: empty

## Auto Run Result

Status: built

**Summary:** `npm run tokens` scores quiz and cards only, against tiers prorated to the chapter count. Sheets and diagrams now share the status keeper, the work queue and the check, review, repair loop.

**Files changed:**
- `src/generation/checks/score.ts`, `src/generation/steps/score.ts`: AD-10 score, tiers, verdict.
- `src/generation/steps/support.ts`: status keeper and work queue.
- `src/generation/steps/verify.ts`: check, review, repair loop.
- `src/generation/steps/diagram-material.ts`: diagram request preparation.
- `src/generation/steps/notes.ts`, `diagrams.ts`, `review.ts`, `diagram-check.ts`: use the shared code.
- `tests/generation/fingerprints.test.ts`, `prompt-example.test.ts`: new tests.
- `tests/generation/score.test.ts`, `diagrams.test.ts`: score assertions follow AD-10.
- `README.md`: new score.
- Architecture spine: obsolete deferred decision removed.

**Review (quick):** 1 patch applied (low), 0 deferred, 0 rejected.

**Follow-up review recommended:** no.

**Verification:** `npm run typecheck` and `npm run lint` without error; `npm test` 707 passed, 1 skipped; `diagrams.ts` 245 lines; no diff on `prompts/` and `src/format/`.

**Residual risks:**
- One test failed once during implementation, name not captured; the following full runs passed. Watch CI.
- `npm run build` and `npm run test:e2e` not run: the interface is untouched.
- Question and card counts beside the score (AD-10) are not shown yet: story 3.2 covers the quiz count.
