---
title: "Les cours et les chapitres s'affichent dans le nouveau design"
type: feature
ticket: '1'
created: '2026-12-27'
status: built
baseline_revision: 'e651c91e94a3b4de3f1498d58e3d5cfea3ba0e19'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
  - _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md
warnings: [oversized]
deferred:
  - summary: >-
      Opening a course or the course list keeps the previous scroll position.
    evidence: |-
      Only ChapterPage calls window.scrollTo(0, 0); DESIGN.md#Navigation asks every address change to go to the top. Predates this change, more visible with tall cards.
    location: >-
      src/ui/App.tsx
    severity: low
---

<intent-contract>

## Intent

**Traces:** E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-05, E05-REQ-06, E05-REQ-07, E05-REQ-11, E05-REQ-14, E05-REQ-15; OKR-5, OKR-6; INV-2, INV-3, INV-4, INV-5, INV-10, INV-13

**Problem:** The screens have a minimal layout with colours and fonts written in the CSS.

**Approach:** Put the values of `DESIGN.md` in `src/format/design.ts`, expose them as CSS properties, serve Atkinson Hyperlegible Next locally, and redraw the course list, chapter list and messages as "Pas à pas", in light and dark.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-13. UI text in French. Colours, fonts and durations come only from `design.ts`. Chapter colour is `(rank % 6) + 1`, rank = 0-based position in the displayed list. CSP `default-src 'self'`: no `<style>` element or `style=` attribute in HTML (CSSOM calls pass).

**Never:** Change of data format, generation, prompts or server writes; external request; sheet display structure (rail, one section per screen, element shapes, non-breaking spaces belong to ticket 5.2); phone sheet layout, view transitions and tile-to-rail morph (ticket 5.3); new runtime dependency; course content or mockup files in git.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-01 | Tokens | `design.ts` against the `DESIGN.md` front matter | Equal values; no colour, font or duration literal elsewhere in `src/ui` | Test fails |
| E05-REQ-02 | Theme | System light, then dark | Body background `bg`, then `bg-dark` | None |
| E05-REQ-03 | Font | Home loaded | `.woff2` served by the local server, font loaded, OFL licence versioned | System fallback |
| E05-REQ-04 | Courses | `#/` | "Revisio" `h1`; one card link per course with title, marks, one numbered strip per chapter; hover widens the first strip | Marks "découpage échoué", "à régénérer" as pills |
| E05-REQ-05, 07 | Chapters | Five synthetic chapters | Back link, `h1` course title, tiles in order, colours 1 to 5, "Fiche : *état*" | Tile without sheet: tint, no link, no arrow; "échoué", "à régénérer" in `bad`; "échec de la mise à jour" as inverted pill |
| E05-REQ-06 | No course | Empty catalog | Title and text of `DESIGN.md#States` | None |
| E05-REQ-06 | Server down | Fetch fails | Title and text of `DESIGN.md#States`, `role="alert"` | None |
| E05-REQ-06 | Unknown course or chapter, unreadable course | Such an address | Message screen with "Tous les cours" back link | None |
| E05-REQ-06 | Loading, course without chapter | Pending fetch; zero chapter | "Chargement…" with four squares; "Aucun chapitre à afficher." | None |
| E05-REQ-11 | Narrow | 390 px wide | Strips above the title, no horizontal scroll | None |
| E05-REQ-14 | Keyboard | Tab through both lists | Links reached, 3 px focus outline offset 3 px; strips, big numbers, icons, squares `aria-hidden` | None |
| E05-REQ-15 | Existing data | Current fixtures | Displayed unchanged; fixtures not edited | None |

</intent-contract>

## Code Map

- `_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md` -- source of values (front matter) and of screens, components, states, accessibility; read-only.
- `work/_design/src/core.css`, `b.css`, `b.js` -- reference mockup (git-ignored, read-only): CSS and markup of `home`, `course`, `message`. Port, replacing every literal by a token.
- `work/_design/src/fonts/atkinson-hyperlegible-next-latin-wght-{normal,italic}.woff2` -- font files; OFL licence text comes from npm package `@fontsource-variable/atkinson-hyperlegible-next` (`npm pack` in a temp folder, no dependency added).
- `src/ui/App.tsx` -- `CourseList`, `CourseChapters`, `Page`, `ChapterPage`, `Unreachable`, `hasSheet`, `SUPPORT_NAMES`, `STATE_NAMES`. Keep loading and routing logic; the sheet branch keeps its markup.
- `src/ui/app.css` -- current styles, including sheet rules with literal colours.
- `src/ui/main.tsx` -- entry point; `zod-config.ts` stays the first import.
- `src/ui/library.ts` -- `CourseView`, `ChapterView`; unchanged.
- `src/server/server.ts` -- already serves `.woff2`; unchanged.
- `biome.json` -- `src/format` imports no other module.
- `e2e/library.spec.ts`, `notes.spec.ts`, `home.spec.ts` -- assert list item texts, heading levels and the unreachable sentence; fixture `e2e/fixtures/courses/systemes` has five displayed chapters covering every state.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/design.ts` -- export `DESIGN`, mirroring the `DESIGN.md` front matter keys `colors`, `typography`, `spacing`, `rounded`, `motion`, `breakpoints`, `components` -- one source (AD-16).
- [x] `src/ui/theme.ts` -- `applyDesign(root)` sets custom properties through `style.setProperty` (colours as `light-dark(x, x-dark)`, font, ease, durations, sizes used by the CSS); call it from `main.tsx` before rendering.
- [x] `src/ui/fonts/` -- the two `.woff2`, their licence file, `fonts.css` with `@font-face`; import from `main.tsx`.
- [x] `src/ui/screens/CourseList.tsx`, `CourseChapters.tsx`, `Message.tsx` -- screens per `DESIGN.md#Screens`, `#Components`, `#States`; chapter colour classes `h1`..`h6`.
- [x] `src/ui/App.tsx` -- use these screens; sheet page uses `Message` for its messages.
- [x] `src/ui/app.css` -- "Pas à pas" for lists and messages, hover and waiting motion, `prefers-reduced-motion` cancels all animation and transition, `≤ 640px` rules; existing sheet rules keep their layout with token colours.
- [x] `tests/ui/design.test.ts` -- front matter of `DESIGN.md` equals `DESIGN` (small parser for this YAML subset); scan `src/ui` for colour, font and duration literals outside `@font-face`.
- [x] `e2e/design.spec.ts` -- cover the matrix rows E05-REQ-02 to REQ-14.
- [x] `e2e/library.spec.ts`, `e2e/notes.spec.ts`, `e2e/home.spec.ts` -- adapt assertions to the new markup and texts.

**Acceptance Criteria:**
- E05-REQ-05: WHEN a course opens, the interface shall display its chapters as coloured tiles, in light and in dark.
- E05-REQ-15: The interface shall display the existing synthetic data without any change to it.

## Implementation Notes

- `src/ui/screens/` also holds `hue.ts` (chapter colour class) and `Icon.tsx` (chevrons); `SupportLine` lives in `CourseChapters.tsx` and serves the sheet page too.
- Component geometry (tile height, strip padding, big number size) stays in `app.css`: `DESIGN` mirrors the front matter exactly. Colours, fonts and durations all come from it.
- Course and chapter titles in cards and tiles are `h2` headings.
- The sheet page keeps its markup, inside a `.reading` column of `reading-max`.

Sheet page: ticket note added on entry 2 of the epic (scroll to top on address change, sheet layout kept under `.reading`). Review patches were applied in the main session, because resuming the implementation subagent would have run it in the background.

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 7 findings — high 0, medium 1, low 6, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Sheet `h3` rule removed, section titles took browser defaults -- restored under `.reading`, with the other sheet sizes and spacing the change had altered.
  - `[low]` `[patch]` "échec de la mise à jour" pill invisible on the sheet in dark -- pill scoped to `.tile`, sheet shows it in `bad`.
  - `[low]` `[patch]` Strips cut off beyond about 12 chapters on a phone -- strips wrap, 44px minimum.
  - `[low]` `[defer]` No scroll to top from course list to chapters -- predates this change.
  - `[low]` `[reject]` Component sizes written in `app.css` -- REQ-01 covers colours, fonts and durations; moving sizes needs new tokens in `DESIGN.md` and more plumbing, with no visible effect.
  - `[low]` `[patch]` Colour scan knows few named colours -- list extended.
  - `[low]` `[patch]` A new front matter section would go unnoticed -- test compares the section names.

## Design Notes

`@media` cannot read custom properties: the CSS writes `640px`, matching `DESIGN.breakpoints.phone`. The `@font-face` family name is the only font literal in CSS.

The course title takes its capital through `::first-letter` on an inline-block span.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass

## Auto Run Result

Status: built

**Change:** course list, chapter list and messages drawn as "Pas à pas" in light and dark; values of `DESIGN.md` in `src/format/design.ts`; Atkinson Hyperlegible Next served locally.

**Files:**
- `src/format/design.ts` -- design values.
- `src/ui/theme.ts`, `main.tsx` -- values set as CSS properties.
- `src/ui/fonts/` -- two `.woff2`, OFL licence, `fonts.css`.
- `src/ui/screens/` -- course list, chapter tiles, messages, icon, chapter colour.
- `src/ui/App.tsx`, `app.css` -- use the screens; new styles, sheet layout kept.
- `tests/ui/design.test.ts`, `e2e/design.spec.ts`, `e2e/library.spec.ts`, `e2e/notes.spec.ts` -- tests.

**Review:** quick. 5 patched (1 medium, 4 low), 1 deferred (scroll to top), 1 rejected (component sizes in CSS: outside REQ-01, no visible effect). Follow-up review recommended: no.

**Verification (after patches):** `npm run typecheck` and `npm run lint` clean; `npm test` 429 passed, 1 skipped; `npm run test:e2e` 23 passed on Edge.

**Residual risks:** OKR-6 (your judgement on real courses) and Chromium in CI not checked. The wrapping of strips has no test. Vite warns about a chunk over 500 kB.
