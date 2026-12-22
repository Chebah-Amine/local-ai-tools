---
title: 'La CI vérifie un squelette Revisio sur chaque pull request'
type: feature
ticket: '1'
created: '2026-12-22'
status: built
baseline_revision: 'a2bce5470d9cda65b3b570611889ea1c7112cd18'
route: full
route_source: auto
risk: medium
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

**Traces:** E01-REQ-01, E01-REQ-02, INV-5, INV-8

**Problem:** Revisio n'a aucun code : ni paquet, ni commandes, ni CI. Les onze stories suivantes en dépendent.

**Approach:** Créer le paquet npm avec ses sept scripts, une page d'accueil « Revisio », les frontières d'imports vérifiées par Biome, les dossiers de cours ignorés par git et le workflow `revisio` de l'architecture.

## Boundaries & Constraints

**Always:**
- INV-5 : Revisio affiche les supports de chaque cours avec la même interface ; la génération d'un cours produit uniquement des données au format fixe.
- INV-8 : les sources des cours restent hors du dépôt git, qui est public.
- Versions exactes de la section Stack de l'architecture.
- YAML du workflow identique à celui de l'architecture.

**Never:**
- Modifier les autres outils du dépôt et leurs fichiers.
- `generate` et l'extraction (1.2), `tokens` (1.12), le serveur, `npm start`, `revisio.bat` et le relais `content/` de `dev` (1.10).
- Schémas Zod, `revisio.config.json`, `prompts/` ou dossiers de modules vides créés d'avance.
- Pousser la branche, rendre le workflow obligatoire, appeler Claude.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-02 | Dossiers ignorés | `git check-ignore -v` sur `cours/x`, `work/x`, `content/x`, un par un | Chaque chemin est ignoré par `revisio/.gitignore` | Aucune |
| E01-REQ-02 | Règle retirée | Un des trois motifs absent | `npm test` échoue et nomme le chemin | Échec du test |
| E01-REQ-01 | Import interdit | `src/ui`, `src/server` ou `src/generation` importe l'un des deux autres | `npm run lint` échoue | Message Biome |
| E01-REQ-01 | Format isolé | `src/format` importe `ui`, `server` ou `generation` | `npm run lint` échoue | Message Biome |
| E01-REQ-01 | Import permis | Un des trois modules importe `src/format` | `npm run lint` passe | Aucune |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `.gitignore` -- n'ignore que `cours/`.
- `AGENTS.md` -- section « Running and verifying » : paragraphe « No `package.json` yet » à retirer.
- `../.gitattributes` -- LF partout ; rien à changer.
- `../.github/workflows/` -- n'existe pas. `../.github/modernize` et `.github/` (dans `revisio/`) ne sont pas concernés.
- Architecture, sections « Stack » et « Structural seed and operations » -- versions, arborescence, scripts, YAML.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `package-lock.json` -- `type: module`, `private`, `engines.node >=24.11`, scripts de l'architecture pour `build`, `typecheck`, `lint`, `format`, `test`, `test:e2e`, `dev` ; installer avec `--save-exact` tous les paquets npm de Stack (même inutilisés ici), plus `@types/node` 24, `@types/react`, `@types/react-dom`. `playwright-core` (E02) reste transitif via `@playwright/test`.
- [x] `tsconfig.json` -- `strict`, `noEmit`, `allowImportingTsExtensions`, `verbatimModuleSyntax`, `erasableSyntaxOnly` ; couvre `src`, `tests`, `e2e` et les configurations.
- [x] `biome.json` -- `files.includes` limité au code et aux configurations de Revisio (hors `_bmad/`, `.claude/`, `_bmad-output/`, `skills-lock.json`, `content/`, `work/`) ; frontières d'imports par `overrides`.
- [x] `index.html`, `src/ui/main.tsx`, `src/ui/App.tsx` -- page `lang="fr"`, titre de document et `h1` « Revisio ».
- [x] `vite.config.ts` -- plugin React ; Vitest limité à `tests/**/*.test.ts`.
- [x] `.gitignore` -- ajouter `work/`, `content/`, `node_modules/`, `dist/`, `test-results/`, `playwright-report/`.
- [x] `tests/gitignore.test.ts` -- les deux premières lignes de la matrice.
- [x] `playwright.config.ts`, `e2e/home.spec.ts` -- `webServer` compile puis lance `vite preview` sur `127.0.0.1:4317` (`--strictPort`, `reuseExistingServer: false`) ; `msedge` en local, Chromium si `CI` ; le parcours vérifie le `h1`.
- [x] `../.github/workflows/revisio.yml` -- copier le YAML de l'architecture.
- [x] `AGENTS.md` -- retirer le paragraphe « No `package.json` yet », garder « Run from `revisio/`. ».

**Acceptance Criteria:**
- E01-REQ-01: WHEN `npm ci` puis `typecheck`, `lint`, `test`, `build`, `test:e2e` et `npm audit --audit-level=high` tournent depuis `revisio/`, chaque commande shall sortir avec le code 0.
- E01-REQ-01: WHEN `npm run format` puis `npm run lint` tournent, lint shall sortir avec le code 0.
- E01-REQ-01: WHEN `npm run dev` tourne, l'interface servie shall afficher le titre « Revisio ».
- E01-REQ-01: WHEN le parcours ouvre l'interface compilée, l'interface shall afficher le titre « Revisio » sur une page en français.
- E01-REQ-01: WHEN une pull request modifie `revisio/**` ou le workflow, le workflow `revisio` shall lancer les jobs `check` et `e2e` décrits par l'architecture.
- E01-REQ-01: `AGENTS.md` shall ne plus contenir « No `package.json` yet ».

## Implementation Notes

- `@types/node` 24.19.5, `@types/react` 19.3.4, `@types/react-dom` 19.3.0 (exact).
- `biome.json` lists the linted folders; a new top-level code folder must be added to `files.includes`. `index.html` is not linted.
- The `**/server` import pattern also blocks package subpaths such as `react-dom/server` in `src/ui`.
- All local verification commands and manual checks pass. The `revisio` workflow has not run: it runs on the epic pull request.

## Plan Change Log

## Review Triage Log

### 2026-12-22 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `tests/gitignore.test.ts` accepts a rule from the repository root `.gitignore` — the regex made `revisio/` optional; patched to require `revisio/.gitignore`.
  - `[low]` `[patch]` `tests/gitignore.test.ts` accepts a `!` rule — `git check-ignore -v` prints negations too; patched to reject them, checked by replacing `content/` with `!content/x` (the test fails).
  - `[low]` `[reject]` `## Auto Run Result

Status: built

**Summary:** Revisio package skeleton: seven npm scripts, French « Revisio » home page, Biome import boundaries, git-ignored course folders, `revisio` CI workflow.

**Files changed:**
- `package.json`, `package-lock.json` -- scripts and exact pinned dependencies.
- `tsconfig.json`, `vite.config.ts`, `playwright.config.ts` -- typecheck, build, unit and end-to-end setup.
- `biome.json` -- lint, format and module boundaries.
- `index.html`, `src/ui/main.tsx`, `src/ui/App.tsx` -- home page.
- `.gitignore` -- course data, dependencies and outputs ignored.
- `tests/gitignore.test.ts`, `tests/boundaries.test.ts`, `e2e/home.spec.ts` -- one test per matrix row and the home page journey.
- `../.github/workflows/revisio.yml` -- `check` and `e2e` jobs.
- `AGENTS.md` -- « No `package.json` yet » paragraph removed.

**Review:** quick lens, 3 findings. Patched: 2 low. Deferred: none. Rejected: 1 low (stale result section of this plan: no code defect, rewritten at finalization). Follow-up review recommended: false.

**Verification:**
- `npm ci`, `typecheck`, `lint`, `test` (15 tests), `build`, `test:e2e` (1 journey, Edge), `npm audit --audit-level=high` (0 vulnerabilities): exit 0 on the patched tree.
- `npm run format` then `lint`: exit 0.
- `npm run dev`: served page shows « Revisio » with `lang="fr"`; server stopped.
- Workflow compared with the architecture YAML: identical.

**Residual risks:**
- The `revisio` workflow has never run (Linux, Chromium): it runs on the epic pull request.
- The `**/server` pattern also blocks `react-dom/server` in `src/ui`.
- A new top-level code folder must be added to `biome.json` `files.includes`; `index.html` is not linted.
