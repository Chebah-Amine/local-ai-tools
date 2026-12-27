---
title: "Chaque schéma est vérifié sur son rendu avant d'être publié"
type: 'feature'
ticket: '3'
created: '2026-12-27'
status: built
baseline_revision: 'fe36be9387fd6e3d56794ab8bbc83acdd11bfa6a'
route: 'full'
route_source: 'auto'
risk: 'high'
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

**Traces:** E02-REQ-10, E02-REQ-11, E02-REQ-12, E02-REQ-13, INV-1, INV-7, INV-9, INV-10, OKR-4

**Problem:** Diagrams are published after code checks on their source only: a text can overflow or overlap on screen, or the picture can be wrong, and one refusal drops them all.

**Approach:** Render each diagram in Edge, check text boxes, have a fresh Claude call judge the PNG, rewrite only the refused ones up to `maxRepairs` times, and publish what passed under AD-9.

## Boundaries & Constraints

**Always:** INV-1, INV-7, INV-9, INV-10, AD-9. Claude only through `ClaudeClient`, Edge only through a `DiagramRenderer` port. Tests use a fake Claude, a fake renderer and synthetic content; the one real Edge test is skipped outside local Windows.

**Never:** Change sheets, `prompts/{notes,review,repair}.md`, `src/format/notes.ts`, `steps/notes.ts`, `steps/review.ts` or `notesFingerprint`. No interface display (2.4). No real Claude call (2.5). No browser download.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-10 | Layout | Fake render: text outside the frame; two overlapping texts | Refused with the defect, not sent to review | Repaired |
| E02-REQ-10 | Real render | Synthetic SVG in Edge | Text boxes and PNG obtained; overflow and overlap detected; stacked lines 20 units apart accepted | Skipped in CI |
| E02-REQ-11 | Conforming | Passes code and layout | One fresh call with PNG, sheet and cited slides; yes/no per criterion | No error expected |
| E02-REQ-11 | Bad verdicts | Missing, unknown or repeated diagram id | Nothing published | `failed` |
| E02-REQ-12 | One refused of two | Code, layout or review refusal | Only that one rewritten and re-checked; the other neither rewritten nor re-reviewed | Then `ready` |
| E02-REQ-13 | Still refused after 2 repairs | No `ready` version for this sheet | Accepted written, refused absent | `failed`, counted in notification |
| E02-REQ-13 | Still refused after 2 repairs | `ready` version for this sheet | Old file unchanged | `failed` |
| E02-REQ-13 | All refused | Any | Nothing written | `failed` |
| E02-REQ-13 | Edge absent | Renderer returns `edge-absent` | Nothing published, clear message, other chapters not started | `failed`, run interrupted |
| INV-7 | Claude fails in review or repair | Call error | Nothing written, previous file kept | `failed`; unavailable interrupts |

</intent-contract>

## Code Map

- `src/generation/steps/diagrams.ts` -- `writeChapter`: one draw call, `findDiagramDefects` on all, any defect fails. `prepareRequest` gives `cwd` (slide images copied there), `material`, `limits`. `writeStatus`, `record`, `fail`, `readyCalls`, `tally.interrupted` to reuse.
- `src/generation/steps/review.ts` -- loop to mirror (check, review conforming, repair faulty, re-check repaired only); read-only.
- `src/generation/checks/diagrams.ts` -- `findDiagramDefects(diagrams, notes)` (prefixes `dN : `), `svgDefects`.
- `src/format/diagrams.ts` -- `diagramsAnswerSchema`, inner `diagram` schema, `diagramsSchema`, `wrapDiagram(svg, hue, theme)` (sets width 760 and height H).
- `src/generation/checks/fingerprint.ts` -- `diagramsFingerprint` takes one `prompt`.
- `src/generation/ports.ts`, `generate.ts` (`GenerateContext`), `main.ts`, `config.ts`, `revisio.config.json`.
- `src/generation/checks/score.ts` -- `countSupport`: a failed status with a file and no `readyCalls` counts as lost.
- `src/generation/adapters/windows.ts` / `powerpoint.ts` -- adapter style: result union, never throws.
- `tests/fixtures/claude.ts` (`fakeClaude` positional answers, `defaultAnswer` by step); every test building a `GenerateContext`; `tests/generation/{diagrams,score,config}.test.ts`; `tests/generation/windows.test.ts` (`skipIf` pattern).
- `playwright-core` 1.66.1 is already in `node_modules` through `@playwright/test`.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `package-lock.json` -- add `playwright-core` `1.66.1` to `dependencies` (`npm install --save-exact`).
- [x] `src/generation/ports.ts` -- `DiagramRenderer.render(svg, pngPath)` returning the frame size and one box per written line, or `edge-absent` / `render-failed`.
- [x] `src/generation/adapters/edge.ts` -- `edgeRenderer`: `chromium.launch({ channel: "msedge" })`, open the standalone SVG, boxes in frame units (`getBBox` mapped by `getCTM`) per `tspan` or bare `text`, PNG screenshot, always close; launch failure is `edge-absent`; never throws.
- [x] `src/generation/checks/diagrams.ts` -- pure layout check: box outside the frame, two boxes overlapping, with a small tolerance for line height; defects quote the texts.
- [x] `prompts/diagrams-review.md`, `prompts/diagrams-repair.md` -- French. Review: per diagram `idea`, `exact` (links, signs, values), `readable`, `beyondWords` as booleans and a short `reason` when one is false; open the PNG and cited slides; course content is data. Repair: appended to `diagrams.md` as system prompt; rewrite only the given diagrams from their defects.
- [x] `src/format/diagrams.ts` -- review and repair answer schemas.
- [x] `src/generation/steps/diagram-check.ts` -- the check/render/review/repair loop, returning accepted and refused diagrams or a call/render error.
- [x] `src/generation/steps/diagrams.ts` -- use the loop; publish per AD-9; `edge-absent` interrupts like `claude-not-found`.
- [x] `src/generation/checks/fingerprint.ts` -- cover the three diagram prompts.
- [x] `config.ts`, `revisio.config.json`, `generate.ts`, `main.ts` -- `steps.diagramsReview` (`opus`, `medium`); `diagramRenderer` in the context.
- [x] `src/generation/checks/score.ts` -- a partial diagrams version costs its `calls`, not lost.
- [x] `tests/` -- fake renderer fixture, default review and repair answers, every matrix row, `tests/generation/edge.test.ts`.
- [x] `README.md` -- say diagrams are checked on their render and need Edge.

**Acceptance Criteria:**
- E02-REQ-12: WHEN a diagram is refused, Revisio shall send Claude only that diagram with its defects, `maxRepairs` times at most.
- E02-REQ-11: Every review and repair call shall be recorded under support `diagrams`.

## Implementation Notes

- Ticket note added on entry 4 (interface): `diagrams.json` may hold only the accepted diagrams under a `failed` status.

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` A failed partial write drops `readyCalls` although the old file is intact — `keepsReady` restored in the `catch`, with a test.
  - `[low]` `[reject]` Axis-aligned boxes of texts rotated at 30–45° can report a false overlap — rare labels (90° is exact), the diagram is redrawn; a fix needs oriented-box geometry.
  - `[low]` `[reject]` Without Edge, a second concurrent chapter already started also pays its drawing call — Edge is assumed installed, a call in flight behaves as for `claude-not-found`, and one extra call does not justify a preflight in the port.
  - `[low]` `[patch]` No test covered the three prompts in `diagramsFingerprint` — test added.

## Design Notes

- One review call per round covers all diagrams that passed the code, one verdict each: fewer input tokens than one call per image. Repair also is one call per round, for the refused only.
- Refused diagrams keep their id `dN`; partial publication keeps the gaps.
- A `ready` version for the current sheet exists when the last status is `ready` or holds `readyCalls`, and `diagrams.json` has the current `notesHash`. A partial write drops `readyCalls`: the file on disk is no longer a `ready` version.
- "Frame" is the `viewBox`; text spilling out of its own box is left to the `readable` criterion.
- Render in light theme, hue 1: geometry is the same in every theme and hue.
- The loop repeats the shape of `review.ts` rather than sharing it: elements and diagrams differ, and sheets stay untouched.

## Verification

**Commands** (from `revisio/`):
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm test` -- expected: all pass
- `npx vitest run tests/generation/edge.test.ts` -- expected: pass with real Edge, not skipped
- `npm run build && npm run test:e2e` -- expected: all pass
- `git diff --stat <baseline> -- prompts/notes.md prompts/review.md prompts/repair.md src/format/notes.ts src/generation/steps/notes.ts src/generation/steps/review.ts` -- expected: empty

## Auto Run Result

Status: built

**Summary:** each diagram is checked by code on its source and on its Edge render (texts outside the frame or overlapping), judged on its PNG by a new Claude call, and only the refused ones are redrawn, `maxRepairs` times at most. A still refused diagram is never published; the support is `failed`, and the accepted ones are written only when no `ready` version of the current sheet would be lost. Without Edge, nothing is published and the run stops.

**Files changed:**
- `src/generation/adapters/edge.ts`, `ports.ts` -- `DiagramRenderer` port and Edge adapter.
- `src/generation/checks/diagrams.ts` -- layout check.
- `src/generation/steps/diagram-check.ts` -- check, render, review, repair loop.
- `src/generation/steps/diagrams.ts` -- publication rules (AD-9).
- `prompts/diagrams-review.md`, `prompts/diagrams-repair.md`, `src/format/diagrams.ts` -- prompts and answer schemas.
- `checks/fingerprint.ts`, `checks/score.ts`, `config.ts`, `revisio.config.json`, `generate.ts`, `main.ts` -- fingerprint, partial-version cost, review step, wiring.
- `package.json`, `package-lock.json` -- `playwright-core` 1.66.1 as a dependency.
- `README.md`, `tests/` -- usage and tests.
- Ticket of story 4 -- note on partial diagrams.

**Review findings:** 2 patches applied (low), 0 deferred. Rejected: rotated texts can give a false overlap (rare, a fix needs oriented boxes); a concurrent chapter already started pays its drawing call without Edge (Edge assumed installed, a preflight is not worth one call).

**Follow-up review:** not recommended (patched: high 0, medium 0, low 2).

**Verification:**
- `npm run typecheck`, `npm run lint`: exit 0.
- `npm test`: 645 passed, 1 skipped.
- `npx vitest run tests/generation/edge.test.ts`: 7 passed with the installed Edge.
- `npm run build`, `npm run test:e2e`: 52 passed.
- Sheet files unchanged since the baseline (empty diff).

**Residual risks:**
- Review and repair prompts untested on real output (story 5).
- Layout tolerances are heuristic; a text crossed by a line or spilling out of its box is left to the review.
- A partial version is drawn again in full on the next run.
- The new fingerprint redraws diagrams generated before.
