---
title: 'The application opens the list of courses and their chapters'
type: feature
ticket: '10'
created: '2026-12-23'
status: built
baseline_revision: '09ca121bb9e4a54fa1ae5325c173e0dfc0b0feb6'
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

**Traces:** E01-REQ-21, E01-REQ-22, E01-REQ-24, OKR-1, OKR-5, INV-5, INV-10, INV-12

**Problem:** Generated content cannot be browsed: there is no server and the UI is an empty title.

**Approach:** A read-only local server for `dist/` and `content/`, a French UI listing courses, then one course's chapters with the state of each support, and `revisio.bat` to open it by double-click.

## Boundaries & Constraints

**Always:** INV-5 (one UI, no code or test of identity per course). INV-10 (a failed support keeps its last valid version and spoils no other). INV-12 (no list mixes courses). AD-2: `node:http`, `127.0.0.1:4317`, `GET` and `HEAD` only. Data read from `content/` is validated by Zod. UI text in French. `src/ui` and `src/server` import only `src/format`.

**Never:** No change to the format written by the generation, nor to the Biome import rules. No display of the sheet itself, its sources or removals (ticket 1.11). No token score (ticket 1.12). No new dependency. No request to the Internet.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-21 | Serve | `GET`/`HEAD` of `/`, a `dist/` asset, a `content/` file | 200 with its content type; `HEAD` has no body | Missing file: 404 |
| E01-REQ-21 | Method | `POST /`, `PUT`, `DELETE` | Refused | 405 |
| E01-REQ-21 | Path escape | `/content/../package.json`, `%2e%2e`, `%5c`, drive or stream `:`, NUL, bad encoding, link leaving the root | Refused, nothing read outside | 403 (400 for bad encoding) |
| E01-REQ-21 | Host | `Host` other than `127.0.0.1:4317` or `localhost:4317` | Refused | 403 |
| E01-REQ-21 | Port taken | A second start | French message; with `--open`, the browser opens on the running app | No stack trace |
| E01-REQ-22 | Courses | Two courses | Both titles listed; opening one shows its chapters only | No course: French hint to run `generate` |
| E01-REQ-22 | Order | Chapters of several documents | Document order, then first slide position | No error expected |
| E01-REQ-22 | Chapter state | No status; `ready`; `failed` without notes; `failed` with notes | « à générer »; « prêt »; « échoué »; « échec de la mise à jour » | `ready` without `notes.json`: « à générer » |
| E01-REQ-22 | Split failed | `course.status.json` is `failed`, with or without `course.json` | Course marked « découpage échoué » | Without `course.json`: titled by its slug |
| E01-REQ-22 | Retired | Chapter with no slide | Not listed | No error expected |
| E01-REQ-24 | Unknown version | `formatVersion` 999 in any `content/` file read | « à régénérer » on that course or chapter; the rest displays | Invalid JSON or schema: same label, no crash |

</intent-contract>

## Code Map

Paths relative to `revisio/`.

- `src/format/course.ts` -- `courseSchema` (`title`, `documents[].slides[{id,position}]`, `chapters[{id,title,document,slides}]`; no slide means retired).
- `src/format/status.ts` -- `courseStatusSchema`, `supportStatusSchema` (strict, `state` ready/failed).
- `src/format/notes.ts` -- `notesSchema`. `src/format/supports.ts` -- `SUPPORTS`; only `notes` is generated so far.
- `src/generation/` -- read-only here: writes `content/<slug>/course.json`, `course.status.json`, `<chapter>/notes.json`, `<chapter>/notes.status.json`.
- `src/ui/App.tsx`, `src/ui/main.tsx`, `index.html` -- empty shell; `e2e/home.spec.ts` expects the `h1` « Revisio ».
- `playwright.config.ts` -- serves with `vite preview` today. `vite.config.ts` -- no proxy. `package.json` -- no `start`.
- `tests/boundaries.test.ts` -- import filter. `.gitignore` ignores every `content/` folder: fixtures need another name.
- Node runs TypeScript directly: `.ts` extensions, `import type`, no `enum`. `.gitattributes` (repo root) gives `*.bat` CRLF.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/catalog.ts` -- schema of the course list `{ courses: slug[] }` -- shared by server and UI.
- [x] `src/server/server.ts` -- request handler over given `distDir` and `contentDir`: method, host and path refusals, static files, `/content/index.json` -- REQ-21.
- [x] `src/server/main.ts` -- listen on `127.0.0.1:4317`; options `--open` and `--content <dir>` -- REQ-21.
- [x] `src/ui/library.ts` -- load and validate the catalog, courses and statuses with an injected `fetch`; derive order and states -- REQ-22, REQ-24.
- [x] `src/ui/App.tsx` (plus a small stylesheet) -- course list and one course's chapters, hash navigation `#/<slug>` -- REQ-22.
- [x] `package.json`, `vite.config.ts`, `revisio.bat` -- `start` script; dev proxy of `/content` to the server (`changeOrigin`); the bat moves to its folder, builds, starts with `--open`, pauses on failure -- REQ-21.
- [x] `playwright.config.ts`, `e2e/fixtures/courses/`, `e2e/library.spec.ts` -- build then serve two synthetic courses with the real server; cover states, failed split, retired chapter, version 999, no external request -- REQ-22, REQ-24.
- [x] `tests/server/server.test.ts`, `tests/ui/library.test.ts` -- one test per matrix row (raw request paths) -- REQ-21, REQ-22.
- [x] `README.md`, `AGENTS.md` -- how to open the app; `npm start` in the commands.

**Acceptance Criteria:**
- E01-REQ-22: WHILE the app is used, the browser shall request nothing outside `127.0.0.1:4317`.
- E01-REQ-21: WHEN `npm start` runs on a built app, `GET http://127.0.0.1:4317/` shall answer 200.

## Implementation Notes

- Note added to ticket 11 (entry 11): `removals` is valid for the displayed sheet only when the state is `ready`.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `APP_URL` is exported and never used — confirmed by search; line deleted from `src/server/server.ts`.
  - `[low]` `[reject]` A course folder that cannot be listed makes the whole catalog answer 500 — needs a permission error or a removal between two reads of a local folder written by the generation; the fix adds a guard.
  - `[low]` `[reject]` The note added to ticket 11 has no accents — cosmetic, and this workflow never edits a ticket file by hand.

## Design Notes

**Catalog.** A static server cannot list folders, so it answers `/content/index.json` with the folders of `content/` whose name is a slug and that hold `course.json` or `course.status.json` (a first failed split has only the latter). Everything else is plain files; all state logic stays in the UI. A 404 means the file is absent.

**Path check.** Split the raw request path before any URL normalisation, decode each segment, refuse `..`, `\`, `/`, `:` and NUL, then check the real path stays under the root.

**Headers.** `Content-Security-Policy: default-src 'self'` (offline guarantee), `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` (a new generation shows on reload).

**Removals** (story note). `removals` in `notes.status.json` describes the displayed sheet only when the state is `ready`; ticket 1.11 gets a note, since the written format does not change here.

**Invalid files.** The UI shows « à régénérer » for any unreadable data file: regenerating is the fix, and AD-4 asks not to crash.

## Verification

**Commands:**
- `npm run typecheck` -- expected: no error
- `npm run lint` -- expected: no error
- `npm test` -- expected: all pass
- `npm run test:e2e` -- expected: all pass (builds first)

## Auto Run Result

Status: built

**Summary:** a read-only local server and a French interface list the courses, then the chapters of one course with the state of their notes; `revisio.bat` builds, starts and opens it.

**Files changed:**
- `src/server/server.ts`, `src/server/main.ts`: server on `127.0.0.1:4317`, refusals, course list, `--open`, `--content`.
- `src/format/catalog.ts`, `src/format/course.ts`: course list schema, exported `idSchema`.
- `src/ui/library.ts`, `App.tsx`, `app.css`, `main.tsx`, `vite-env.d.ts`: loading, states, display.
- `revisio.bat`, `package.json`, `vite.config.ts`, `playwright.config.ts`: start script, dev proxy, e2e on the real server.
- `tests/`, `e2e/`: server and library tests, journeys on two synthetic courses.
- `README.md`, `AGENTS.md`: how to open the app.

**Review:** quick lens. Patched 1 (low): unused `APP_URL`. Deferred 0. Rejected 2, reasons in the triage log.

**Follow-up review recommended:** false.

**Verification:** `npm run typecheck`, `npm run lint` clean; `npm test` 302 passed, 1 skipped (real Claude test); `npm run test:e2e` 5 passed. No real Claude call.

**Residual risks:**
- `revisio.bat` and the browser opening by `--open` were not run: double-click it once before the pull request.
- The new server tests have not run on Linux CI.
- The interface shows only the support it can read (`notes`); a later epic adds its schema to `READABLE` in `src/ui/library.ts`.
