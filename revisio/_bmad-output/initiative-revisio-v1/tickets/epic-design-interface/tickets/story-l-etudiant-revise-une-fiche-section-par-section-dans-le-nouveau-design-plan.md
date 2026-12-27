---
title: "L'étudiant révise une fiche section par section dans le nouveau design"
type: feature
ticket: '2'
created: '2026-12-27'
status: built
baseline_revision: 'c8efb2a3870887e5351f43205d5e0e9c81fa3d54'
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
deferred: []
---

<intent-contract>

## Intent

**Traces:** E05-REQ-07, E05-REQ-08, E05-REQ-09, E05-REQ-10, E05-REQ-14, E05-REQ-15; OKR-5, OKR-6; INV-2, INV-3, INV-4, INV-5, INV-10, INV-13

**Problem:** The sheet is one long page in the old minimal layout.

**Approach:** On desktop, show one section per address with the chapter rail, step bar, "next" card and the element shapes of "Pas à pas".

## Boundaries & Constraints

**Always:** INV-2, INV-3, INV-4, INV-5, INV-10, INV-13. UI text in French. Colours, fonts and durations only from `design.ts`. Chapter colour from its 0-based rank in the ordered chapter list, same as the chapter tiles. CSP `default-src 'self'`: no `style=` attribute in HTML. Everything E01-REQ-23 shows stays: sources, complements, corrections, removals, failed update.

**Never:** Change of data format, `formatVersion`, prompts, generation or fixtures' existing content; change to the "Cours" and "Chapitres" screens; new dependency; course content or mockups in git. Left to ticket 5.3: phone floating bar, drawer, rail list hidden, sticky steps, table blocks and stacked cards at 640 px, view transitions, tile-to-rail morph.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E05-REQ-08 | Section by address | `#/c/ch`, `/2`, `/0`, `/x`, `/99` | Section 1, 2, 1, 1, last; one section shown; browser "Back" returns | No error |
| E05-REQ-08 | Address change | Scrolled page, any new address | Top of page | None |
| E05-REQ-09 | Rail and card | Click a rail entry; "Section suivante" | That section; on the last one "Chapitre suivant" in the next chapter's colour if it has a sheet, else "Fin du chapitre — Retour aux chapitres" | Unreadable next chapter gives the fallback card |
| E05-REQ-09 | Arrows | Left, Right; with Alt, Ctrl or Meta; in a field or table; at bounds | Previous or next section; nothing in the other cases | None |
| E05-REQ-07 | Colour | Chapter of rank n | Rail, steps, bullets, table header, card in colour `(n % 6) + 1` | None |
| E05-REQ-10 | Elements | Each kind of element and nature | Shapes and labels of `DESIGN.md#Components`; one chip per source; KaTeX failure shows LaTeX as code | None |
| E05-REQ-10 | Spaces | Text with `: ; ! ? » % →`, `«`, code, formula | No-break space where there was a space, outside code and formulas | None |
| E05-REQ-10 | No sheet | `à générer`, `échoué`, `à régénérer` by address | Rail alone, empty reading zone | No new console error |
| E05-REQ-10 | Removals, failed update | As today | Notice on the rail; inverted pill "échec de la mise à jour" | None |
| E05-REQ-09 | Next chapter not generated | Open a sheet whose next chapter has no file | No console error | Fallback card |
| E05-REQ-14 | Names | Current section, sources, rail list | `aria-current="step"`, "Source : " read, list named "Sections", steps and icons `aria-hidden`; focus `field-ink` on the rail | None |
| E05-REQ-15 | Existing data | Current fixtures | Displayed without regeneration | None |

</intent-contract>

## Code Map

- `DESIGN.md` (in `context`) -- `#Components`, `#Screens`, `#Navigation`, `#States`, `#Accessibility`: source of truth.
- `work/_design/src/b.js` (`sheet`, `element`, `after`, `keydown`) and `b.css` from `/* Sheet */`; `core.css` (reset, `.sr`) -- git-ignored mockup, read-only: port markup and CSS, every colour, font and duration becoming a custom property.
- `src/ui/App.tsx` -- hash routing (`slug`, then `rest` joined as `chapterId`), `ChapterPage` (keyed by chapter, scrolls to top), `<main className="page">` wraps every screen; the sheet needs full width. Keep the chapter page from loading the course list.
- `src/ui/notes/chapter.ts` -- `loadChapter` returns `ChapterView`; add the chapter's rank and the next chapter (id, title, rank) only when it has a readable sheet.
- `src/ui/library.ts` -- `read`, `readSupport`, private `orderedChapters` (reuse for rank and next).
- `src/server/server.ts` -- `reply`; an absent file answers 404, which the browser logs as a console error.
- `src/ui/notes/Notes.tsx`, `inline.ts` -- element rendering, `toMathML`; removals notice lives here today.
- `src/ui/screens/` -- `SupportLine` (`CourseChapters.tsx`), `Icon.tsx`, `hue.ts`, `Message.tsx`.
- `src/ui/app.css` -- `.h1`..`.h6` give `--c`/`--t`; sheet rules under `.reading` to replace; `.failed b` is global (on the rail only `.off` tiles should be `bad`: contrast).
- `src/format/design.ts`, `theme.ts` -- tokens `--type-*`, `--space-*`, `--round-*`, `--motion-*`; `components` are not exposed, use the colour and radius variables.
- `tests/ui/{notes,chapter,design}.test.ts`, `tests/server/server.test.ts`, `e2e/notes.spec.ts`, `e2e/design.spec.ts` (tile colour of rail ranks) -- fixture `systemes` order: introduction (ready, one section), boucles, stocks, delais (failed update), archetypes.

## Tasks & Acceptance

**Execution:**
- [x] `src/server/server.ts` -- a `content/` request with the query `?optional` answers 204 instead of 404 for an absent file; other refusals unchanged.
- [x] `src/ui/library.ts`, `notes/chapter.ts` -- export the ordering; `read` treats 204 as absent; load the next chapter's state with `?optional`; a failure there never fails the page.
- [x] `src/ui/notes/typography.ts`, `Notes.tsx` -- no-break spaces on displayed data text except code and formulas; element shapes, source chips with slide icon; render one section.
- [x] `src/ui/notes/SheetScreen.tsx` -- rail, step bar, "Section n sur N", section, next card, arrow keys, current rail entry centred in its own scroll.
- [x] `src/ui/App.tsx` -- parse `n` (digits only, clamped), scroll to top on every address change, use the sheet screen.
- [x] `src/ui/screens/Icon.tsx`, `src/ui/app.css` -- slide icon; sheet styles: two columns above 899 px; at or below it one column with the rail as header, its section list kept (only way to choose a section until 5.3).
- [x] `tests/ui/notes.test.ts`, `chapter.test.ts`, new `typography.test.ts`, `tests/server/server.test.ts` -- spaces, next chapter, 204.
- [x] `e2e/sheet.spec.ts`, `e2e/notes.spec.ts` -- cover the matrix; a multi-section, multi-chapter case comes from `page.route` on the fixtures.

**Acceptance Criteria:**
- E05-REQ-09: WHEN the student browses a synthetic chapter by keyboard and by click, the interface shall lead them through every section to the next chapter, each source visible.
- E05-REQ-15: The interface shall display the existing synthetic data without any change to it.

## Implementation Notes

- The rail is a `header`, not an `aside`: `complementary` stays the role of a "Complément" alone.
- `Notes.tsx` renders one section (`Section`); the removal notice is in `SheetScreen.tsx`, covered end to end.
- Only the next chapter is read with `?optional`: a chapter without sheet opened by address still logs its own absent files, as before.
- At 640 px and below, the correction stays in two columns and tables scroll, until ticket 5.3.

Note added on entry 3 of the epic: rail list kept below 899 px, no stacking at 640 px, Shift + arrow also changes section.

## Plan Change Log

## Review Triage Log

### 2026-12-27 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` A punctuation mark opening or closing a bold segment kept a breakable space -- `noBreak` now runs on the whole text before segmentation, looks past `**` and skips code spans; two tests added.
  - `[low]` `[patch]` `.next` had a transition with no transform to animate -- line removed.

## Design Notes

The next card needs the next chapter's files, often absent. A `?optional` request keeps the console clean without a listing endpoint; the server stays read-only.

A formula that scrolls keeps the arrows as section navigation: `DESIGN.md` excepts fields and tables only. A table wrapper must be focusable for the exception to apply.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass

## Auto Run Result

Status: built

**Change:** on desktop, the sheet shows one section per address, with the chapter rail, step bar, "next" card, arrow keys and the element shapes of "Pas à pas".

**Files:**
- `src/ui/notes/SheetScreen.tsx` -- rail, one section, next card, arrow keys.
- `src/ui/notes/Notes.tsx`, `typography.ts`, `screens/Icon.tsx` -- element shapes, source chips, no-break spaces.
- `src/ui/notes/chapter.ts`, `library.ts` -- chapter rank and next chapter.
- `src/server/server.ts` -- `?optional` answers 204 for an absent content file.
- `src/ui/App.tsx`, `app.css`, `screens/CourseChapters.tsx` -- routing of `n`, scroll to top, sheet styles.
- `e2e/sheet.spec.ts`, `e2e/notes.spec.ts`, `tests/ui/`, `tests/server/server.test.ts` -- tests.

**Review:** quick. 2 patched (2 low), 0 deferred, 0 rejected. Follow-up review recommended: no.

**Verification (after patches):** `npm run typecheck` and `npm run lint` clean; `npm test` 450 passed, 1 skipped; `npm run test:e2e` 34 passed on Edge.

**Residual risks:** not checked on real courses nor in Chromium (CI). A Revisio server already running keeps the old code until restarted. Opening by address a chapter without sheet still logs 404s for its own absent files, as before.
