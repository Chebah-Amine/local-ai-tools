<!-- bmad:context -->
<!-- Verified 2026-12-22 against d878ef5. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## revisio

Generates revision material for master's courses: detailed notes, flashcards, MCQs, exercises, mock exams with answer keys, and diagrams. The UI is written once; per course, Claude produces only content in a fixed data format. Stack: one npm package in TypeScript on Node.js 24 LTS (≥ 24.11), React and Vite for the UI, Zod for the data format, Biome, Vitest and Playwright; JSON files, no database. Planning lives in `_bmad-output/`.

## Policy

- Never invent course content: every fact comes from the course, or is labelled as a complement.
- Cite the source of each claim: slide number, slide notes or the student's notes ("diapo 20", "notes de la diapo 19").
- Label anything not in the course "Complément" and keep it apart from course content.
- When the course is wrong or muddled, keep its statement and add a "Correction" with the reason; never rewrite it silently.
- Generate per-course content as data in the fixed format only; never regenerate HTML or CSS per course.
- Never commit course sources: `cours/` is git-ignored because the repository is public.
- Never hand-edit `_bmad/` or `.claude/skills/bmad*`: the BMAD installer regenerates them. Customize through `bmad-customize` (stored in `_bmad/custom/`).
- Branch per epic: `epic/<ID>-<slug>` with the BMAD epic ID, created from `main`.

## Where things are

- Course sources: `cours/<course-slug>/`, one folder per course.
- Before writing code, read `_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md`: module boundaries, decisions (AD-n) and pinned versions.

## Running and verifying

Run from `revisio/`.

- Install: `npm ci`
- Build: `npm run build` (`vite build`)
- Generate a course: `npm run generate -- <course-slug>` (calls the real Claude)
- Token score of a course: `npm run tokens -- <course-slug>` (only reads `content/`)
- Open the app: `npm start` (`node src/server/main.ts`), after a build; `-- --content <dir>` serves another data folder. `npm run dev` reads `content/` through it.
- Typecheck: `npm run typecheck` (`tsc --noEmit`)
- Lint: `npm run lint` (`biome ci .`); fix formatting with `npm run format` (`biome check --write .`)
- Tests: `npm test` (`vitest run`)
- End to end: `npm run test:e2e` (`playwright test`)
- Never call the real Claude in tests or CI, it spends the subscription: use synthetic recorded responses and a synthetic course.
- CI runs on Linux, so PowerPoint, Edge and Windows notification integration tests are skipped there: run them locally before a PR that touches those adapters.
- The `revisio` CI workflow is not a required check: confirm it is green before merging a PR that touches `revisio/`.

## Conventions that differ from defaults

- Write generated revision content in French; code, file names and commits stay in English.

## Known pitfalls

- Start Claude Code sessions in `revisio/`, not the repository root: the BMAD skills in `.claude/skills/` are not loaded otherwise.

<!-- /bmad:context -->

## End-to-end tests

After an address change (`goto` to another hash, a link), a view transition may show the new screen late: assert with retrying `expect` calls.

## Documentation style

- Keep documents concise: rules, decisions and their reasons, without repetition.
- Never note that a change follows a correction or an earlier request; just write the current version.
