---
title: 'A rerun of generate only redoes what is missing'
type: feature
ticket: '9'
created: '2026-12-23'
status: built
baseline_revision: '204d5882f3e64e6021d22d636cee842d979fc135'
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
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-18, E01-REQ-19, E01-REQ-20, E01-REQ-12, E01-REQ-25, INV-7, INV-10, OKR-2

**Problem:** `generate` rewrites every notes file on each run, one chapter at a time, stops at the first failure, and lets two runs write the same course. A rerun after a failure or a quota limit pays again for valid notes.

**Approach:** Fingerprint the inputs of each support and skip an unchanged `ready` one, isolate chapter failures while stopping when Claude is unavailable, run chapters in a bounded pool, lock the course, and add `--chapter`, `--support`, `--force`.

## Boundaries & Constraints

**Always:** INV-7 (every failed support is marked and the run notifies once). INV-10 (a failure never removes the last valid version nor spoils another support). The fingerprint covers the AD-11 inputs and nothing else. `calls` in a status holds every call since the previous `ready` version, failures included (OKR-2). Ports keep in-memory fakes; tests never call the real Claude. User messages in French.

**Never:** `--force` never splits again (`course.json` unchanged by it). No UI work (ticket 1.10). No token score command (later ticket). No diagrams, quiz or cards generation. No new dependency.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-19 | Two runs in a row | All notes `ready`, inputs unchanged | Second run makes no Claude call, files untouched, exit 0 | No error expected |
| E01-REQ-19 | One input changes | Slide text, attached student note, language, a notes/review/repair prompt or `formatVersion` | Only the concerned chapters are regenerated | No error expected |
| E01-REQ-19 | Ignored change | Chapter title, slide position, document file name, model, effort | No call | No error expected |
| E01-REQ-19 | `--force`, `--chapter <id>`, `--support notes` | `ready` notes | Force regenerates the selection; `--chapter` limits to one chapter | No error expected |
| E01-REQ-19 | Bad option | Unknown option, missing value, unsupported `--support` | Usage line, exit 1, nothing written, no notification | Terminal only |
| E01-REQ-19 | Unknown chapter | `--chapter` naming no chapter with slides | Exit 1, message names the identifier | One notification |
| E01-REQ-18 | Forced regeneration fails | `ready` notes, failing answer | Old `notes.json` unchanged, status `failed` with reason | One notification |
| E01-REQ-18 | One chapter fails | Invalid answer, timeout, refused notes, unreadable status | Other chapters are still generated; status `failed` (unreadable status left as is) | `[id] reason` on terminal, one notification counting the failures |
| E01-REQ-12 | Quota at chapter 2, then rerun | `claude-unavailable` or `claude-not-found` | No further chapter starts; rerun generates only the missing ones | One notification "Exécution interrompue" |
| E01-REQ-19 | Bounded calls | More chapters than `concurrency` | Never more than `concurrency` calls in flight | No error expected |
| E01-REQ-20 | Second run on a locked course | First run still in progress | Second exits 1 without any call or write | Terminal message naming the lock file, no notification |
| E01-REQ-20 | Stale lock | Lock of a dead process | Ignored and removed | No error expected |
| E01-REQ-25 | Failures then success | Failed attempts, then `ready` | `calls` holds all of them; after a `ready`, the count restarts | No error expected |

</intent-contract>

## Code Map

Paths relative to `revisio/`.

- `src/generation/generate.ts` -- argument parsing, run flow, `summarizeFailures`, `reportFailure`; `failedSupports = 1` hack goes away.
- `src/generation/steps/notes.ts` -- `writeNotes` (sequential, stops at first failure, returns `Outcome`), `writeChapter` (status, call accumulation, atomic write), `prepareRequest` (prompts, images in `work/<slug>/chapters/<id>`), `slidesOf`.
- `src/generation/checks/notes.ts` -- `notesFor(chapter, course, studentNotes)`: attached notes `{file, text}`.
- `src/format/status.ts` -- `supportStatusSchema` (strict). `src/format/course.ts` -- frozen slides carry `fingerprint`. `src/format/supports.ts` -- `SUPPORTS`.
- `src/generation/steps/prepare.ts` -- `findCourse` (private), `CourseError`; `prepare` replaces `work/<slug>/`, so the lock cannot live inside it.
- `src/generation/adapters/claude.ts` -- every CLI error is `claude-failed` today. `src/generation/ports.ts` -- `ClaudeError` codes.
- `src/generation/config.ts`, `revisio.config.json` -- add `concurrency`.
- `tests/fixtures/claude.ts` -- `fakeClaude` answers in call order, `testConfig` loads the real config.
- `tests/generation/{generate,notes,review,claude,config}.test.ts` -- existing expectations of stop-at-first-failure, the summary text and `claude-failed` change with this ticket.

## Tasks & Acceptance

**Execution:**
- [x] `src/generation/adapters/claude.ts`, `src/generation/ports.ts` -- add code `claude-unavailable` -- separates quota or outage from a chapter's own failure.
- [x] `src/generation/checks/fingerprint.ts` -- new pure function hashing the notes inputs -- AD-11.
- [x] `src/format/status.ts` -- optional `fingerprint` in `supportStatusSchema` -- old files stay readable and are regenerated.
- [x] `src/generation/steps/notes.ts` -- skip unchanged `ready`, `chapter` and `force` inputs, bounded pool, continue after a chapter failure, stop on unavailability, return counts -- REQ-18, REQ-19.
- [x] `src/generation/steps/lock.ts` -- per-course lock -- REQ-20.
- [x] `src/generation/generate.ts` (and `findCourse` export in `steps/prepare.ts`) -- options with `node:util` `parseArgs`, lock, final tally, summary that says "Exécution interrompue" only when interrupted -- REQ-12, REQ-20.
- [x] `src/generation/config.ts`, `revisio.config.json` -- `concurrency: 2` -- REQ-19.
- [x] `tests/generation/resume.test.ts` (new) plus the existing tests -- one test per matrix row.

**Acceptance Criteria:**
- E01-REQ-19: WHEN a synthetic run is interrupted after one chapter and `generate` is run again, the system shall call Claude for the missing chapters only and end with every chapter `ready`.
- E01-REQ-12: IF a run is interrupted or counts a failed support, THEN the system shall send exactly one notification and exit non-zero.
- E01-REQ-19: WHEN a run ends, the terminal shall show how many notes were written, skipped and failed.

## Implementation Notes

- Ticket 12 noted: a failed regeneration leaves in `calls` only the calls since the last `ready`.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 6, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Kept notes name the former document after a rename — confirmed: the skip path left `source.document`; `followRename` rewrites it without any call, test added.
  - `[low]` `[reject]` Kept notes can cite a removed slide id after delete, split, identical re-insert — confirmed in `align`; needs that exact sequence, the source then shows as a removed slide, and the fix needs id remapping or an input outside AD-11.
  - `[low]` `[reject]` `rmdir` of `work/` by one course can fail another course's lock write — needs two first-ever runs within microseconds; the fix adds handling.
  - `[low]` `[reject]` Two runs started at the same instant can both be refused — no data harm, a rerun works; an arbitration rule adds complexity.
  - `[low]` `[patch]` "relit" and "répare" lines name no chapter under the pool — each line now starts with the chapter identifier.
  - `[low]` `[patch]` `--split-only --chapter <unknown>` exits 0 — the chapter check now runs before the `--split-only` return, test added.

## Design Notes

**Unavailable vs chapter failure.** `claude-failed` (chapter only) when the envelope is an error with a `subtype` starting `error_max_`, or `api_error_status` 400 or 413 (that request is refused). Every other CLI failure (other envelope errors, unreadable output, spawn error) is `claude-unavailable`: stop. Timeout and invalid answer stay chapter failures. Detection by message text is avoided. In the adapter, parse `api_error_status` as optional.

**Fingerprint.** SHA-256 of JSON: slide fingerprints in chapter order, attached notes `{file, text}`, language, the text of `notes.md`, `review.md`, `repair.md` with CRLF normalised (git may convert them), `NOTES_FORMAT_VERSION`. The note file name is in because sources cite it; the AD-11 "file name" exclusion is about documents. Model and effort are out. Skip requires `state: ready`, equal fingerprint and a readable `notes.json` matching the schema; otherwise regenerate. A skipped chapter is not rewritten and no image is copied.

**Pool.** `concurrency` workers pull chapters from a queue; calls inside a chapter are sequential, so calls in flight never exceed it. On unavailability, chapters in flight finish, none starts. An unexpected exception in one chapter is caught there and counted, so no worker outlives the lock.

**Lock.** Each run creates `work/<slug>.lock-<pid>-<uuid>` then lists the others of that slug: one with a live pid (`process.kill(pid, 0)`, `EPERM` counts as alive) refuses the run; dead ones are removed. Create-then-list cannot let two runs both pass. Take it after `findCourse`, before `prepare`, release in `finally`; remove `work/` again if this run created it and it is empty. A refusal is like a usage error: no notification, the run never started.

**Summary.** `Revisio : échec pour « x ». [Exécution interrompue, supports|Supports] échoués : N.` plus `Découpage échoué.` as today.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run build` -- expected: success

## Auto Run Result

Status: built

**Summary:** a rerun of `generate` skips unchanged notes, goes on after a failed chapter, stops when Claude is unavailable, runs 2 chapters at a time, locks the course and accepts `--chapter`, `--support`, `--force`.

**Files changed:**
- `src/generation/adapters/claude.ts`, `src/generation/ports.ts`: `claude-unavailable` code.
- `src/generation/checks/fingerprint.ts`: fingerprint of the notes inputs.
- `src/generation/steps/notes.ts`: skip, pool, failure isolation, tally.
- `src/generation/steps/lock.ts`: per-course lock.
- `src/generation/generate.ts`, `src/generation/steps/prepare.ts`: options, lock, summary.
- `src/format/status.ts`: optional `fingerprint`.
- `src/generation/config.ts`, `revisio.config.json`: `concurrency`.
- `README.md`, `tests/`: usage and tests.

**Review:** quick lens. Patched 3 (all low): renamed document, chapter in review log lines, `--split-only` with unknown chapter. Deferred 0. Rejected 3, reasons in the triage log.

**Follow-up review recommended:** false.

**Verification:** `npm run typecheck`, `npm run lint` clean; `npm test` 261 passed, 1 skipped (real Claude test); `npm run build` succeeds. `npm run test:e2e` not run (no UI change). No real Claude call.

**Residual risks:**
- Unavailable versus chapter failure rests on `subtype` and `api_error_status`, tested with synthetic envelopes only.
- Notes written before this change have no fingerprint: the first run regenerates them all, on the subscription.
- A reused Windows PID can make a stale lock refuse a run; the message names the file to delete.
