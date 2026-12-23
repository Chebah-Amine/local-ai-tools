---
title: 'The student reads the token score of a course'
type: feature
ticket: '12'
created: '2026-12-23'
status: built
baseline_revision: '8ab1e717cbfbf586b38dd02ec0ecc830351f2f82'
route: 'full'
route_source: 'auto'
risk: 'high'
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-26, E01-REQ-27, OKR-1, OKR-2, OKR-3, OKR-5, INV-2, INV-12

**Problem:** The calls to Claude are recorded but no command turns them into the OKR-2 score, and nothing shows whether the interface changed while a course was generated.

**Approach:** `npm run tokens -- <course-slug>` reads `content/` and prints the AD-10 score with and without diagrams; `generate` notes a git fingerprint of `src/ui` and `src/format` at the start and end of each run.

## Boundaries & Constraints

**Always:** AD-10 for the score. `tokens` only reads: it writes nothing and never calls Claude. INV-2 and INV-12 (sources and frozen split are not touched). Terminal text in French. `src/generation` imports only itself and `src/format`. A fingerprint that cannot be taken never fails a generation.

**Never:** No UI change. No new dependency. No change to prompts, models, effort, or the calls made. No diagrams, quiz or cards generation (E02 to E04). No real Claude call. The student's own check (generate the course, 15 claims per sheet) is manual and not simulated.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-26 | Score | Ready supports with repairs and earlier failures | Without diagrams: detection + `notes`, `quiz`, `cards` output tokens of chapters with slides. With: the same plus `diagrams` | No error expected |
| E01-REQ-26 | Detection | `fullSplitStart` set or absent | Calls from that index, or all | `course.status.json` absent or invalid: said unreadable, score incomplete |
| E01-REQ-26 | Failed `--resplit` then successful one | Failed attempts before the retry | They are counted | No error expected |
| E01-REQ-26 | Input | Any | Input, cache read and cache write tokens of the counted calls, outside the objective | No error expected |
| E01-REQ-26 | Unknown count | A counted call `unknown` | Number of such calls, score said underestimated | Signalled |
| E01-REQ-26 | Missing support | No status, never ready, or no support file | Per support, number of chapters without it; calls of a never-ready support are counted | Signalled |
| E01-REQ-26 | Failed update | `failed` status, valid earlier file, `readyCalls` | The current version counts `readyCalls`; later failed tokens are shown apart, counted with the next version | No `readyCalls`: its count is said lost |
| E01-REQ-26 | Objective | All of `notes`, `quiz`, `cards` present and counts complete, or not | Compared to 42 000, or said not comparable | No error expected |
| E01-REQ-26 | Bad argument | No slug, unknown or unsplit course | Usage or message, exit code 1 | Nothing written |
| E01-REQ-27 | Same code | All noted fingerprints equal | « interface inchangée » | No error expected |
| E01-REQ-27 | Changed code | Start and end, or two runs, differ | « l'interface a changé » | Signalled |
| E01-REQ-27 | Not provable | No record, a run without end, or git unavailable | Said not verifiable | Generation unaffected |

</intent-contract>

## Code Map

Paths relative to `revisio/`.

- `src/format/status.ts` -- `claudeCallSchema`, `courseStatusSchema`, `supportStatusSchema` (strict objects). Add optional `readyCalls` (support), optional `resplitStart` (course), and `runsSchema`.
- `src/format/supports.ts` -- `SUPPORTS`. `src/format/course.ts` -- `courseSchema`, `idSchema`; current chapters have `slides.length > 0`.
- `src/generation/steps/notes.ts` `writeChapter` -- `calls` restart after a `ready` status. There `readyCalls` = previous `calls` when previous is `ready`, else previous `readyCalls`; written while `failed`, dropped on `ready`.
- `src/generation/steps/chapters.ts` `splitCourse` -- `if (resplit && course) fullSplitStart = firstCall`. A failed resplit must keep its first index in `resplitStart`, used and cleared by the next successful resplit; `writeStatus` must carry it through other runs.
- `src/generation/steps/files.ts` -- `readJson` (never throws on bad JSON), `writeJson`.
- `src/generation/generate.ts` -- `GenerateContext`, `generate` (lock, `finally`); `main.ts` wires adapters; `slug.ts` `slugify`.
- `tests/generation/*.test.ts` build a `GenerateContext`; `tests/fixtures/` holds shared fakes.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/status.ts` -- the three additions -- data the score needs.
- [x] `src/generation/steps/notes.ts`, `steps/chapters.ts` -- keep `readyCalls` and `resplitStart` -- no counted token is lost.
- [x] `src/generation/adapters/git.ts`, `steps/runs.ts`, `generate.ts`, `main.ts` -- `codeVersion` port; record each run in `content/<slug>/runs.json`.
- [x] `src/generation/checks/score.ts` (pure), `steps/score.ts` (reads), `tokens.ts` (command), `package.json` script `tokens`.
- [x] `tests/generation/score.test.ts`, `runs.test.ts`, existing tests -- cover the matrix with synthetic states and exact numbers; a temporary git repository for the adapter.
- [x] `README.md`, `AGENTS.md` -- document the command.

**Acceptance Criteria:**
- E01-REQ-26 (OKR-2): WHEN `npm run tokens -- <course-slug>` runs, the command shall print the score with and without diagrams and leave `content/` unchanged.
- E01-REQ-27 (OKR-1): WHEN `generate` runs on a split course, `runs.json` shall hold the fingerprint of its start and of its end.

## Implementation Notes

- A pending split (`pendingDocuments`) also makes the score not comparable: a document without chapters would otherwise go unnoticed.
- A run killed during the first detection leaves no entry in `runs.json`.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 5 findings — high 0, medium 2, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` A course generated before runs were noted could read « interface inchangée » — `runs.json` now starts with an unknown run when the course was already split, with a test.
  - `[medium]` `[patch]` A run killed during a later split left no entry — the start is now written before the split too, with a test. A kill during the first split is covered by the unknown run of the next one.
  - `[low]` `[reject]` A rerun that generates nothing after an interface change reads « l'interface a changé » — real only for a course whose supports are all done; each run is to be noted (E01-REQ-27) and telling the runs apart adds a field and a branch.
  - `[low]` `[reject]` `resplitStart` stays until a `--resplit` succeeds, so partial detections in between are counted — needs a failed resplit, a file change, then a resplit; it only overstates the score, and the fix adds branches.
  - `[low]` `[patch]` The structural seed of the architecture does not list `runs.json` — line added.

The implementing subagent could only be resumed in the background, so the patches were applied in the main session.

### 2026-12-23 — Follow-up review pass
- verdicts: 1 findings — high 0, medium 1, low 0, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` An `unknown` diagram call made the score not comparable to the objective, which leaves diagrams out — only unknown calls outside diagrams block it, with a test.

## Design Notes

- The score follows AD-10's interval: previous `ready` version to current one. Failed calls after the current version belong to the next, so they are shown apart, not added.
- Fingerprint: SHA-256 of `path blob-hash` lines of the files under `src/ui` and `src/format` (tracked and untracked, not ignored), blob hashes from `git hash-object`, so uncommitted edits count.
- `runs.json` is its own file: `course.status.json` is rewritten by the split. Format: `{formatVersion: 1, runs: [{start: string|null, end?: string|null}]}`, `null` when git failed. Written only once `course.status.json` exists: after the split, then in `finally`. An unreadable `runs.json` is left as is and reported.
- The fingerprints of all runs of the course are compared: OKR-1 spans the whole generation.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass
- `npm run tokens -- dynamique-des-systemes` -- expected: a score, `content/` unchanged

**Manual checks (student):**
- Generate the test course, read the score (≤ 42 000 without diagrams), check 15 claims per sheet (13 exact), see the notification on a failure.

## Auto Run Result

Status: built

**Summary:** `npm run tokens -- <course-slug>` prints the AD-10 score of a course with and without diagrams, the input tokens, what is missing or unknown, the comparison to 42 000 and whether the interface changed; `generate` notes a fingerprint of `src/ui` and `src/format` for each run in `runs.json`.

**Files changed:**
- `src/generation/tokens.ts`, `steps/score.ts`, `checks/score.ts`: the command and the score.
- `src/generation/adapters/git.ts`, `steps/runs.ts`, `ports.ts`, `generate.ts`, `main.ts`: fingerprint and run log.
- `src/format/status.ts`, `steps/notes.ts`, `steps/chapters.ts`: `readyCalls`, `resplitStart`, `runsSchema`, so no counted token is lost.
- `tests/`: score and run tests, updated contexts.
- `package.json`, `README.md`, `AGENTS.md`, architecture spine: script and documentation.

**Review:** quick lens, two passes. Patched 3 medium, 1 low; deferred 0. Rejected 2 low: a rerun that generates nothing can read « interface changée » (each run is to be noted, and the fix adds a field); partial detections between a failed and a successful `--resplit` are counted (rare, only overstates the score). Follow-up pass: 1 medium patched (unknown diagram calls no longer block the objective).

**Follow-up review recommended:** false.

**Verification:** `npm run typecheck`, `npm run lint` clean; `npm test` 388 passed, 1 skipped (real Claude test); `npm run test:e2e` 10 passed; `npm run tokens -- dynamique-des-systemes` prints detection 222, the four supports missing on 4 chapters, objective not comparable, OKR-1 not verifiable. No real Claude call.

**Residual risks:**
- Manual checks of the student not done: generate the test course, read the score (at most 42 000 without diagrams), check 15 claims per sheet (13 exact), see the notification on a failure.
- A pending split also makes the score not comparable.
- OKR-1 stays not verifiable for the test course as long as its `content/` predates `runs.json`; proving it means generating from an empty `content/` folder for this course, which pays the detection again.
- The objective needs quiz and cards, which do not exist yet (E03, E04).
