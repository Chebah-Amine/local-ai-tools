---
title: "L'étudiant révise en écran étroit, avec les transitions, et juge les écrans"
type: feature
ticket: '3'
created: '2026-12-27'
status: built
baseline_revision: '8b1ecf3f673f582810300b1a5e4c4c48014a1e02'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
  - _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E05-REQ-11, E05-REQ-12, E05-REQ-13, E05-REQ-14, E05-REQ-16; OKR-5, OKR-6; INV-2, INV-3, INV-4, INV-5, INV-10, INV-13

**Problem:** On a narrow window the sheet keeps its desktop parts (section list in the header, two-column correction, scrolling tables), and every screen changes without motion.

**Approach:** Apply the narrow layout of `DESIGN.md` (sticky steps, floating bar, drawer, stacking), play its view transitions, and hand the student the OKR-6 grid.

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-13. UI text in French. Colours, fonts and durations only from `design.ts`. CSP `default-src 'self'`. Reduced motion means no animation and no transition. Without the View Transitions API the screen changes at once.

**Never:** Change of layout above 899 px, of section addresses, of sheet content, data format, prompts or fixtures; new dependency; course content, mockups or screenshots of real sheets in git; filling the OKR-6 grid in the student's place.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-11 | Narrow sheet | 899 px, 390 px | No section list in the header; steps stick to the top; floating bar; no horizontal page scroll | None |
| E05-REQ-11 | Phone elements | ≤ 640 px: table, correction | One block per row, titled by the first cell on tint, each other cell preceded by its header; headers visually hidden, still in the page; correction stacked; reading text 18 px | None |
| E05-REQ-11 | Drawer | "n / N", then Escape; a section link; current section link | Opens from the bottom; closes each time; a link shows that section | None |
| E05-REQ-11 | No sheet | `à générer`, `échoué`, `à régénérer` | Rail alone: no bar, no drawer | None |
| E05-REQ-14 | Bar | First and last section; keyboard focus | "Section précédente" / "Section suivante", disabled at bounds; focus outline `white` | None |
| E05-REQ-14 | Arrows | Shift + Left or Right | Section unchanged (text selection) | None |
| E05-REQ-12 | Section change | Next, previous | Next: out 40 px left, in 60 px from the right; previous reversed | No API: instant |
| E05-REQ-12 | Screen change | Between screens; chapter tile to sheet and back | Fade; tile morphs into rail; new screen captured once its data is there | Unreachable or unreadable screen ends the transition; quick successive changes end on the last address |
| E05-REQ-13 | Reduced motion | `prefers-reduced-motion: reduce` | `startViewTransition` not called; no CSS animation or transition | None |

</intent-contract>

## Code Map

- `DESIGN.md` -- `#Screens`, `#Components` (phone bar, drawer, table, correction), `#Navigation` (`### Mouvement`), `#Elevation`, `#Accessibility`: source of truth.
- `work/_design/src/b.js` (`sheet`: `.bar`, `.drawer`; `after`) and `b.css` (`@media` blocks, view-transition rules at the end) -- git-ignored mockup, read-only: port it, colours and durations becoming custom properties.
- `src/ui/App.tsx` -- `useHash` (`useSyncExternalStore`, scrolls to top), `ChapterPage` (loads, shows `Loading` first), `Page` (list screens; `library` state is kept between visits).
- `src/ui/notes/SheetScreen.tsx` -- `useArrowKeys`, rail, steps, article; rank in `chapter.rank`.
- `src/ui/notes/Notes.tsx` -- `BlockView` table and correction. Headers hold bold and code: render them with `Inline`, not `attr()`.
- `src/ui/screens/CourseChapters.tsx` (`Tile`), `Icon.tsx` (add `list`).
- `src/ui/app.css` -- `@media (max-width: 899px)` and `640px` blocks, reduced-motion rule (keep last).
- `src/format/design.ts` -- `motion` tokens `fade`, `slide-out`, `slide-in`, `morph`, `drawer` already exposed as `--motion-*`. No new token.
- `tests/ui/design.test.ts` -- rejects colour, font and duration literals in `src/ui`: shadow `#0005` and veil `#0008` are `color-mix` of `--color-field-ink`.
- `e2e/sheet.spec.ts` -- `serveLongSheet`; its narrow-window test expects the section list: update it. `e2e/notes.spec.ts`, `design.spec.ts`, `home.spec.ts`, `library.spec.ts` must stay green.

## Tasks & Acceptance

**Execution:**
- [x] `src/ui/transition.ts`, `src/ui/App.tsx` -- hash in state; on change, set `data-step` (`next`, `prev`, `screen`) on the root, then, inside `startViewTransition` when available and motion allowed, scroll to top and `flushSync` the new address; the update resolves when the new screen is not loading.
- [x] `src/ui/notes/SheetScreen.tsx`, `screens/Icon.tsx` -- phone bar (links, disabled buttons at bounds, "n / N" button with `popoverTarget`), popover drawer closed on any section choice or address change; ignore Shift in arrows; `view-transition-name: ch-<rank>` on the rail.
- [x] `src/ui/screens/CourseChapters.tsx` -- same name on each tile.
- [x] `src/ui/notes/Notes.tsx` -- each table cell after the first carries its header, shown only ≤ 640 px.
- [x] `src/ui/app.css` -- rail list hidden, sticky steps, bar and drawer ≤ 899 px; table blocks, stacked correction, phone reading size and paddings ≤ 640 px; view transitions (section names only for `next`/`prev`; steps and bar named so they stay above the sliding section); reduced motion.
- [x] `e2e/phone.spec.ts`, `e2e/motion.spec.ts`, `e2e/sheet.spec.ts` -- cover the matrix.

**Acceptance Criteria:**
- E05-REQ-11: WHILE the window is 390 px wide, the student shall be able to go through a whole sheet with the floating bar and the drawer alone.
- E05-REQ-16: WHEN the screens are delivered, the plan shall hold the empty OKR-6 grid, one line per screen and theme, for the student.

## Implementation Notes

- The old and the new section have their own view-transition names (`section-out`, `section-in`, set apart by `data-phase`): with one name, the group would travel from the scrolled position to the top.
- On `next` and `prev` the rail keeps no name of its own, for the same reason when it is scrolled out of view.
- `e2e/support.ts` holds the helpers shared by the sheet, phone and motion tests.

### Grille OKR-6

À remplir par l'étudiant (oui ou non), sur ses vraies fiches.

| Écran | Thème | Agréable à relire | Cohérent | Moderne | Dynamique |
|---|---|---|---|---|---|
| Cours | clair | | | | |
| Cours | sombre | | | | |
| Chapitres | clair | | | | |
| Chapitres | sombre | | | | |
| Fiche | clair | | | | |
| Fiche | sombre | | | | |

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The step bar travelled from the scrolled position during a section change -- its view-transition group no longer animates; e2e assertion added.
  - `[low]` `[reject]` The old screen stays still while the new one loads, instead of "Chargement…", until the browser abandons the transition -- real with a slow server only; the server is local, and the fix adds a timed race.
  - `[low]` `[patch]` The OKR-6 grid asked for a judgement on a phone, which AD-2 rules out -- wording corrected.

## Design Notes

The mockup renders synchronously; the app fetches a chapter first. Holding the transition's update until the screen is ready lets the tile morph into the rail. The browser abandons a transition after a few seconds, so a slow server only loses the animation.

Shift + arrow is left to text selection (note of entry 2 on this ticket).

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass

## Auto Run Result

Status: built

**Change:** on a narrow window the sheet has sticky steps, a floating bar, a drawer of sections and stacked tables and corrections; section and screen changes play the view transitions of `DESIGN.md`.

**Files:**
- `src/ui/transition.ts`, `App.tsx` -- address followed inside a view transition.
- `src/ui/notes/SheetScreen.tsx` -- phone bar, drawer, Shift + arrow ignored.
- `src/ui/notes/Notes.tsx` -- header repeated in table cells.
- `src/ui/screens/CourseChapters.tsx`, `hue.ts`, `Icon.tsx` -- tile and rail transition name, list icon.
- `src/ui/app.css` -- narrow layouts, bar, drawer, transitions.
- `e2e/phone.spec.ts`, `motion.spec.ts`, `support.ts`, `sheet.spec.ts` -- tests.

**Review:** quick. 2 patched (2 low), 0 deferred, 1 rejected (old screen still while loading: slow server only, fix adds a timed race). Follow-up review recommended: no.

**Verification (after patches):** `npm run typecheck` and `npm run lint` clean; `npm test` 451 passed, 1 skipped; `npm run test:e2e` 46 passed on Edge.

**Human step:** the student fills the OKR-6 grid above (E05-REQ-16); each "non" becomes a bug.

**Residual risks:** animations checked by name, not by eye; not checked on real courses nor in Chromium (CI). A click during a transition (about 0.4 s) may be ignored by the browser. A slow server leaves the old screen still for a few seconds.

## Code Review

### 2026-12-27

Whole epic E05. 0 `decision-needed`, 9 `patch` (plus one DESIGN.md wording), 1 `defer`, 2 rejected. Minor findings were left open.

- [x] [Review][Patch] Focus lost and section unannounced after a keyboard change [src/ui/notes/SheetScreen.tsx]
- [x] [Review][Patch] Wide formula not focusable, arrows changed section [src/ui/notes/Notes.tsx]
- [x] [Review][Patch] Missing tests: dark focus outlines, no removal notice, seventh chapter colour, element shapes, mark on the course title, contrast [e2e, tests/ui]
- [x] [Review][Patch] Literal-colour scan missed JSX attributes [tests/ui/design.test.ts]
- [x] [Review][Defer] No `frame-ancestors` nor `Cross-Origin-Resource-Policy` [src/server/server.ts:151] — deferred: pre-existing

Rejected: empty OKR-6 grid (human step by design); e-mail in commit metadata (not in the diff, the user's choice).
