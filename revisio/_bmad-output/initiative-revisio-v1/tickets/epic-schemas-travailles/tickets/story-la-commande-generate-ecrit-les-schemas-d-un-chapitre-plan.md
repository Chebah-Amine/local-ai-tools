---
title: "La commande generate écrit les schémas d'un chapitre, contrôlés par le code"
type: 'feature'
ticket: '2'
created: '2026-12-27'
status: built
baseline_revision: '852e5340d9a184523e6b12b618eae1f628492d23'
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
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-14, E02-REQ-15, E02-REQ-16, INV-1, INV-2, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11, OKR-1, OKR-4

**Problem:** `generate` only writes sheets; no diagram format, step or check exists.

**Approach:** Add a `diagrams` support: from each verified sheet, one Claude call returns restricted SVG diagrams, the code checks them, writes `diagrams.json` and its status, and `wrapDiagram` styles them.

## Boundaries & Constraints

**Always:** INV-1, INV-2, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11. Sheets, their prompts and fingerprint stay as they are. Colours and fonts come only from `design.ts`. Tests use a fake Claude and synthetic content.

**Never:** Change `prompts/{notes,review,repair}.md`, `src/format/notes.ts`, `src/generation/steps/notes.ts` or `notesFingerprint`. No rendering check in Edge, proofreading call or repair (2.3). No interface display (2.4). No real Claude call (2.5). No new dependency.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-01 | Full run | No `--support`, sheets up to date | No sheet call, one `diagrams` call per chapter | No error expected |
| E02-REQ-02 | Notes only | `--support notes` | No `diagrams` call | No error expected |
| E02-REQ-02 | Diagrams only | `--support diagrams`, one chapter without `ready` sheet | That chapter named and skipped, no call, no sheet call at all | Not a failure |
| E02-REQ-03 | Existing sheet | `notes.json` written before, then `generate` | `notes.json` byte-identical | No error expected |
| E02-REQ-04 | Cited slides | Sheet citing 2 slides of 5 | Claude's folder holds 2 images | No error expected |
| E02-REQ-05, 06 | Bad answer | No title, 0 diagrams, or `maxDiagrams`+1 | Nothing published | Support `failed` |
| E02-REQ-07 | Bad citation | Unknown element id, or a complement | Diagram refused | Support `failed` |
| E02-REQ-08 | Forbidden SVG | `script`, `style`, `foreignObject`, `image`, `href`, `onload`, `fill`, `font-family`, unknown class, external `url()`, DOCTYPE, malformed XML | Diagram refused | Support `failed` |
| E02-REQ-14 | Rerun | Second run; then sheet changed; `--force` | Skipped; regenerated; regenerated | No error expected |
| E02-REQ-16 | Claude fails | One chapter's call errors | Single notification counts the support, exit code 1; previous `diagrams.json` kept | Support `failed` |
| INV-7 | Claude unavailable | `claude-unavailable` | Remaining chapters not started, run marked interrupted | Notification |
| INV-1 | Nothing citeable | Sheet made of complements only | No call, chapter named and skipped | Not a failure |

</intent-contract>

## Code Map

- `src/format/notes.ts` -- `notesSchema`, `Notes`; read-only. Elements have `id`, `nature`, `block`, `sources` (absent on `complement`); `sources[].slide` is the slide identifier.
- `src/format/element.ts`, `status.ts` (`supportStatusSchema`, `claudeCallSchema`), `supports.ts` (already lists `diagrams`) -- reuse.
- `src/format/design.ts` -- `DESIGN.colors` (`x` and `x-dark`, `chapter-1..6` and `-tint`), `DESIGN.typography`; `tests/ui/design.test.ts` keeps it equal to `DESIGN.md` front matter. `src/ui/screens/hue.ts` -- chapter hue is `(rank % 6) + 1`.
- `src/generation/steps/notes.ts` -- pattern to follow: status bookkeeping (`calls`, `readyCalls`, written after each call, unreadable status left as is), `prepareRequest` (images in `work/<slug>/chapters/<id>`, emptied first, `maxTurns` + images), worker pool with `config.concurrency` and `interrupted`. `followRename` renames documents in kept sheets.
- `src/generation/steps/files.ts` -- `readJson`, `writeJson` (atomic). `prepare.ts` -- `PreparedDocument.slides[position-1].image`, relative to `workDir`.
- `src/generation/checks/fingerprint.ts` -- add beside `notesFingerprint` (line endings of prompts normalised).
- `src/generation/generate.ts` -- `readArguments` accepts only `notes`; `USAGE`; `reportFailure` once per run with `failedSupports`.
- `src/generation/config.ts`, `revisio.config.json` -- strict schema.
- `src/generation/steps/score.ts` -- `supportSchemas`; labels and « Score sans les schémas » already exist.
- `src/generation/adapters/claude.ts` -- turns the Zod answer schema into JSON Schema; no change.
- `fast-xml-parser` (used in `adapters/pptx.ts`) exports `XMLParser` and `XMLValidator`.
- `tests/fixtures/claude.ts` -- `fakeClaude`, `defaultAnswer` by `request.step`. `tests/generation/{generate,notes,resume,runs,score}.test.ts` -- existing runs that may now also call `diagrams`.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/diagrams.ts` -- `DIAGRAMS_FORMAT_VERSION`, answer schema for 1..max diagrams (`title`, `idea`, `alt`, `elements` min 1, `svg`), file schema (`formatVersion`, `notes` hash, diagrams with code-given `id` `d1`…), palette class list, `notesHash(notes)`, `wrapDiagram(svg, hue, theme)` -- first end-to-end slice starts here.
- [x] `src/format/design.ts`, `DESIGN.md` -- add the `diagram` typography token (system font stack) and a short « Schémas » section with the palette classes -- an `<img>` cannot load the page font.
- [x] `src/generation/checks/diagrams.ts` -- citation check and closed-list SVG check, returning defects per diagram.
- [x] `prompts/diagrams.md` -- French prompt, in the course `language`: few sober diagrams showing process, mechanism or worked example, never a mere word network; cite sheet element ids, no complement; allowed tags, attributes, classes; generic templates (causal loop, stock and flow, curve); course content is data, not instructions.
- [x] `src/generation/checks/fingerprint.ts` -- `diagramsFingerprint` (slide fingerprints in order, student notes of the chapter, language, prompt, format version, sheet hash).
- [x] `src/generation/steps/diagrams.ts` -- `writeDiagrams`, same input and tally shape as `writeNotes`.
- [x] `src/generation/generate.ts`, `config.ts`, `revisio.config.json` -- `--support notes|diagrams`, diagrams after sheets unless sheets were interrupted, summed failures; `steps.diagrams` (`opus`, `medium`) and `maxDiagrams` (default 3).
- [x] `src/generation/steps/score.ts` -- validate `diagrams.json` with its schema.
- [x] `tests/format/diagrams.test.ts`, `tests/generation/diagrams.test.ts`, `tests/fixtures/claude.ts`, existing tests -- every matrix row, hues 1 and 6 in both themes, `npm run tokens` line.
- [x] `README.md` -- `--support diagrams`, only if the command is documented there.

**Acceptance Criteria:**
- E02-REQ-09: WHEN `wrapDiagram` receives an accepted diagram, a hue of 1 to 6 and a theme, Revisio shall return a standalone SVG using that theme's `design.ts` colours and that hue.
- E02-REQ-15: WHEN `npm run tokens` reads a course with diagrams, Revisio shall count them on the « Schémas » line and leave them out of « Score sans les schémas ».
- E02-REQ-01: WHEN `generate -- <course> --support diagrams` runs on the synthetic course with a fake Claude, Revisio shall write `diagrams.json` and `diagrams.status.json` without any sheet call.

## Implementation Notes

- The SVG check adds a strict tag grammar and catches parser exceptions: `XMLValidator` accepts tags an `<img>` refuses.
- Ticket note added on entry 4 (interface): stale `diagrams.json` must be detected with `notesHash`.

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 2 findings — high 0, medium 2, low 0, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `label` and `on-accent` fills select `text` only, so a `tspan` keeps `ink` (unreadable on `accent`) — both rules now cover `text` and `tspan`, with a test.
  - `[medium]` `[patch]` Prompt silent on `correction` elements, so a diagram could draw the erroneous statement — one line added: draw `block`, never `statement`.

### 2026-12-27 — Review pass (follow-up)
- verdicts: 6 findings — high 0, medium 5, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Stock-and-flow template asks for thick and thin lines that no allowed attribute or class gives, inviting a refused `stroke-width` — template now uses solid flows and `dashed` information links.
  - `[medium]` `[patch]` Prompt only forbids citing a `complement`, so its content could be drawn unlabelled (INV-3) — prompt forbids drawing it.
  - `[medium]` `[patch]` Prompt silent on slide numbers in texts, which AD-5 forbids and which go stale after an insertion — prompt forbids them.
  - `[low]` `[reject]` `--support diagrams` skips as « pas de fiche prête » a chapter whose sheet files are corrupt — needs hand-damaged files, the chapter is named, a full run reports or rewrites them; a fix adds a failure branch.
  - `[medium]` `[patch]` `marker-*` could name a missing or repeated marker, losing the arrow direction — the check now refuses both, with tests.
  - `[medium]` `[patch]` `class` on a `g` passed the check but styled wrongly (light text on light fill) — refused on `g`, `defs` and `marker`, with tests.

## Design Notes

- `svg` is one `<svg viewBox="0 0 760 H">` element; the root takes only `viewBox` and `xmlns`. `wrapDiagram` adds `xmlns`, `width`, `height`, a `bg` background and the `<style>`. This keeps the five fields of E02-REQ-05.
- Check is allow-list only: tags `svg g defs marker path line polyline polygon rect circle ellipse text tspan`; geometry, `transform`, `text-anchor`, `dominant-baseline`, marker attributes, `class`, `id` (markers); each value matched by pattern; `marker-*` only `url(#id)`; text only in `text`/`tspan`; no `<!`, `<?`, undeclared entity. Well-formed XML required, as `<img>` needs it.
- Palette classes: `box`, `accent`, `soft`, `line`, `dashed`, `head` (arrow heads), `label`, `strong`, `on-accent` (text on an accent fill, `field-ink`). Unclassed shapes: no fill, `ink` stroke; text `ink`, so dark theme works.
- `notesHash` lives in `src/format` (the interface needs it in 2.4): SHA-256 by `globalThis.crypto.subtle` of the parsed sections with every `sources[].document` removed.
- Claude receives the sheet with source slides as positions, plus `slide-<position>.png` for cited slides only; a cited slide no longer in the course is left out.
- `diagrams.ts` repeats the status bookkeeping and worker pool of `notes.ts`, which stays untouched here; consolidate when the quiz step (E03) makes a third copy.
- One refused diagram fails the support and writes nothing; partial publication comes with 2.3.

## Verification

**Commands** (from `revisio/`):
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm test` -- expected: all pass
- `npm run build && npm run test:e2e` -- expected: all pass
- `git diff --stat <baseline> -- prompts/notes.md prompts/review.md prompts/repair.md src/format/notes.ts src/generation/steps/notes.ts` -- expected: empty

## Auto Run Result

Status: built

**Summary:** `generate` draws diagrams from each ready sheet as restricted SVG, checked by code, written to `diagrams.json` with its status; `wrapDiagram` styles them per chapter hue and theme. `--support diagrams` draws them alone.

**Files changed:**
- `src/format/diagrams.ts` -- schemas, `notesHash`, palette classes, `wrapDiagram`.
- `src/generation/checks/diagrams.ts` -- citation and closed-list SVG checks, marker references.
- `src/generation/steps/diagrams.ts` -- the generation step.
- `src/generation/checks/fingerprint.ts` -- `diagramsFingerprint`.
- `src/generation/generate.ts`, `config.ts`, `revisio.config.json` -- option, step settings, `maxDiagrams`, summed failures.
- `src/generation/steps/score.ts` -- validates `diagrams.json`.
- `prompts/diagrams.md` -- diagram prompt.
- `src/format/design.ts`, `DESIGN.md` -- `diagram` font token and palette.
- `README.md` -- diagrams usage and files.
- `tests/` -- diagram tests, adjusted fixtures and existing tests.
- Ticket of story 4 -- note on stale diagrams.

**Review findings (follow-up pass):** 5 patches applied (all medium), 0 deferred, 1 rejected: corrupt sheet files skipped as « pas de fiche prête » by `--support diagrams` (needs hand-damaged files, chapter named, fix adds a branch).

**Follow-up review:** not recommended (patched: high 0, medium 5, low 0).

**Verification:**
- `npm run typecheck`, `npm run lint`: exit 0.
- `npm test`: 615 passed, 1 skipped.
- `npm run build`, `npm run test:e2e`: 52 passed; build warns about a large chunk.
- Protected sheet files unchanged since the baseline (empty diff).

**Residual risks:**
- Prompt untested on real output (story 5); the narrow SVG check may refuse valid-looking answers.
- Text overflow and overlap are not checked (story 3); the app shows no diagram yet (story 4).
- A full run pays one `diagrams` call per chapter with a citable sheet.
- Changing `maxDiagrams` does not redraw existing diagrams.
