---
title: "Le gras dans un mot s'affiche, et les styles sont rangés par écran"
type: 'feature'
ticket: 'story-le-gras-dans-un-mot-s-affiche-et-les-styles-sont-ranges-par-ecran'
created: '2026-12-27'
status: 'built'
review: 'quick'
review_source: 'pinned'
lenses_ran: ['quick']
baseline_revision: '9d97d18f9dbb8c33ffa921af29fdb5539cc17729'
route: 'full'
route_source: 'auto'
risk: 'low'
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

**Traces:** E02-REQ-24, E02-REQ-25, INV-5, INV-13, OKR-5, OKR-6

**Problem:** A bold marker inside a word (`**C**omprendre`) shows its asterisks on the sheet, and all styles sit in one 1200-line `app.css` just before the diagram screens are added.

**Approach:** Extend `parseInline` for intra-word bold without touching powers, then split `app.css` into one stylesheet per screen with an unchanged rendering.

## Boundaries & Constraints

**Always:** INV-5, INV-13. Powers (`x**2`, `(1+r)**-n`, `2**n`) stay as written. Cascade order is preserved, reduced motion last. Colours, fonts and durations stay custom properties.

**Never:** No CSS rule changes effect, is added or removed. No change to generation prompts, data format or fingerprints. Nothing of stories 2.2 to 2.5 (diagrams).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E02-REQ-24 | Bold starts a word | `**C**omprendre`, `le **S**ystème` | Bold letter, then plain rest, no asterisk | No error expected |
| E02-REQ-24 | Several in one text | `**C**omprendre et **é**valuer **bien**` | `C`, `é`, `bien` bold | No error expected |
| E02-REQ-24 | Powers | `x**2 + y**2`, `(1+r)**-n`, `2**n et 3**m`, `x**n + y**m` | One plain segment, unchanged | No error expected |
| E02-REQ-24 | Open marker before a power | `l'opérateur '**' puis x**n` | Unchanged | No error expected |

</intent-contract>

## Code Map

- `src/ui/notes/inline.ts` -- `MARKERS` regex: alternative 1 code span (group 1), alternative 2 bold (group 2) with `(?![\p{L}\p{N}])` after the closer, which rejects `**C**omprendre`. `parseInline` reads `[marked, code, bold]`.
- `tests/ui/inline.test.ts` -- `it.each` table of input and segments; existing rows must pass unchanged.
- `src/ui/app.css` -- 1243 lines, in order: header comment; shared (root to `.mark`); `/* Messages */`; `/* Courses */`; `/* Chapters */` (`.page-title` to `.tile .update-failed, .rail .update-failed`); `/* Sheet */` (to `.next:hover svg`, then `.bar`/`.drawer`); view transitions; `@media (max-width: 899px)` (sheet only); `@media (max-width: 640px)` (courses, `.mark`, tiles, then sheet elements and tables); reduced motion.
- `src/ui/main.tsx` -- imports `./fonts/fonts.css` then `./app.css`.
- `tests/ui/design.test.ts` -- scans every `.css`/`.ts(x)` under `src/ui` for literals (no change needed); the test `uses the phone breakpoint in the media query` reads `app.css` by name.
- `e2e/` -- existing Playwright journeys over fixtures in `e2e/fixtures/courses`; not to be changed.

## Tasks & Acceptance

**Execution:**
- [x] `src/ui/notes/inline.ts` -- add, before the general bold alternative, one for a letters-only bold run immediately followed by a letter (see Design Notes); update the comment.
- [x] `tests/ui/inline.test.ts` -- add the matrix rows.
- [x] `src/ui/styles/{base,message,course-list,chapters,sheet,transitions,reduced-motion}.css` -- move every rule of `app.css` verbatim with its comments; each `@media` block is split by screen and placed at the end of its screen file (`.mark` phone rule in `base.css`); delete `src/ui/app.css`.
- [x] `src/ui/main.tsx` -- import the seven files in that order, after `fonts.css`.
- [x] `tests/ui/design.test.ts` -- replace the `app.css` check: every stylesheet under `src/ui/styles` is imported by `main.tsx`, reduced motion last; every `max-width` media query is one of `DESIGN.breakpoints`, and both breakpoints are used. Update the `app.css` mention in `src/ui/transition.ts`.

**Acceptance Criteria:**
- E02-REQ-24: WHEN a sheet text contains `**C**omprendre`, the interface shall display « C » in bold with no asterisks.
- E02-REQ-25: The interface shall keep its styles in one file per screen.
- E02-REQ-25: WHEN each screen (courses, chapters, sheet, message) is shown wide and narrow, light and dark, the interface shall render it pixel-identical to before the split.
- INV-13: WHEN the existing end-to-end journeys run, they shall pass unchanged.

## Implementation Notes

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Support line styles, shared with the sheet rail, sat in `chapters.css` — moved `.support`, `.support b` and `.tile .update-failed, .rail .update-failed` to `base.css`; same rules, screenshots identical.
  - `[low]` `[reject]` `ana**lyse**` and `**L’**entreprise` still show asterisks — real but unlikely in course text; E02-REQ-24 covers bold starting a word, and opening after a letter would need guards against powers such as `x**n`.

## Design Notes

Intra-word alternative: `\*\*([\p{L}\p{M}]+)\*\*(?=\p{L})`, keeping the same opening look-behind. Letters only, so a power (digit, sign or bracket after `**`, or a space before the next `**`) cannot match. Dropping the closing look-ahead of the general alternative instead would let `'**' puis x**n` turn bold. A digit after the closer (`**H**2O`) stays unbolded.

`.element strong` keeps its tint and padding, intra-word included: no CSS change is allowed here.

## Verification

**Commands** (from `revisio/`):
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm test` -- expected: all pass
- `npm run build && npm run test:e2e` -- expected: all pass

**Manual checks:**
- Screenshots of each screen (wide/narrow, light/dark, drawer open) taken with a throwaway script before and after the split: pixel-identical.

## Auto Run Result

Status: built

**Summary:** Bold letters at the start of a word (`**C**omprendre`) now render bold without asterisks; powers stay as written. `app.css` is split into one stylesheet per screen.

**Files changed:**
- `src/ui/notes/inline.ts` -- alternative for a letters-only bold run followed by a letter.
- `src/ui/styles/*.css` -- seven files replacing `src/ui/app.css`; shared rules in `base.css`.
- `src/ui/main.tsx` -- imports them in cascade order.
- `src/ui/transition.ts` -- comment names `transitions.css`.
- `tests/ui/inline.test.ts` -- matrix rows.
- `tests/ui/design.test.ts` -- checks every stylesheet is imported, reduced motion last, and the two breakpoints.

**Review findings:** 1 patch applied (low: shared support styles moved to `base.css`), 0 deferred, 1 rejected (`ana**lyse**`, `**L’**entreprise`: unlikely in use, fix needs guards against powers).

**Follow-up review:** not recommended. Patched: high 0, medium 0, low 1.

**Verification:**
- `npm run typecheck`, `npm run lint`: exit 0.
- `npm test`: 530 passed, 1 skipped.
- `npm run test:e2e` (builds first): 52 passed.
- Throwaway Playwright spec: screenshots before the change and after the patch are pixel-identical (courses, chapters, sheets, long sheet with drawer, unknown course; 1200, 700, 390 px; light and dark; reduced motion). The sorted list of built CSS rules is identical.

**Residual risks:**
- Screenshots do not cover loading screens, hover states or animations.
- `.element strong` keeps its tint and padding on a single bold letter, which may look slightly detached from its word; not checked visually.
- `sheet.css` exceeds 300 lines: one file per screen was required.

