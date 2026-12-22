<!-- bmad:context -->
<!-- Verified 2026-12-20 against e5d06da. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## revisio

Generates revision material for master's courses: detailed notes, flashcards, MCQs, exercises, mock exams with answer keys, and diagrams. The UI is written once; per course, Claude produces only content in a fixed data format. Stack not chosen yet. Planning lives in `_bmad-output/`.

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

## Running and verifying

- TODO: build, test and lint commands, once the stack is decided in the architecture step.

## Conventions that differ from defaults

- Write generated revision content in French; code, file names and commits stay in English.

## Known pitfalls

- Start Claude Code sessions in `revisio/`, not the repository root: the BMAD skills in `.claude/skills/` are not loaded otherwise.

<!-- /bmad:context -->

## Documentation style

- Keep documents concise: rules, decisions and their reasons, without repetition.
- Never note that a change follows a correction or an earlier request; just write the current version.
