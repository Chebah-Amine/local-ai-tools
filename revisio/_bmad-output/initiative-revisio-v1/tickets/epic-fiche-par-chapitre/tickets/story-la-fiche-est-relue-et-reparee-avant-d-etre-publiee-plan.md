---
title: "La fiche est relue et réparée avant d'être publiée"
type: feature
ticket: '8'
created: '2026-12-23'
status: built
baseline_revision: '6dfa7d02c55bee5324d3c75311c4109b8d775b83'
route: full
route_source: auto
risk: high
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

**Traces:** E01-REQ-16, E01-REQ-17, OKR-2, OKR-3, INV-1, INV-2, INV-3

**Problem:** La fiche n'est contrôlée que par le code : une source dont la citation existe mais ne soutient pas l'affirmation passe, et un seul élément en défaut fait échouer tout le chapitre.

**Approach:** Un appel Claude neuf relit la fiche avec ses sources et images, un appel de réparation réécrit les seuls éléments en défaut, et ce qui reste faux après 2 réparations est retiré et compté.

## Boundaries & Constraints

**Always:**
- INV-1, INV-2, INV-3 ; AD-1, AD-5, AD-7, AD-10, AD-11 de la spine.
- La relecture ne rend que quatre sortes de défauts : affirmation non soutenue, source fausse, `visual` non confirmé, Complément non signalé.
- Aucun élément n'est publié sans avoir passé les contrôles du code et une relecture.
- `maxRepairs` (2) borne les réparations.
- Aucun test n'appelle le vrai Claude. Aucun paquet npm ajouté. Aucun contenu de cours dans le dépôt.

**Never:**
- Modifier les contrôles du code (citations, portée, KaTeX), le format de `notes.json` ou `course.json`.
- Empreinte, saut d'une fiche `ready`, `--force`, verrou, poursuite après un échec (1.9) ; interface (1.10) ; score `tokens` (1.12).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-16 | Relecture sans défaut | Fiche conforme au code | Un appel `review` avec fiche, sources et images ; aucun `repair` ; `ready`, `removals` 0 | Aucune |
| E01-REQ-17 | Défaut corrigé à la première réparation | Un élément signalé | `repair` ne reçoit que cet élément ; seul lui change ; il est relu seul ; `removals` 0 | Aucune |
| E01-REQ-17 | Réponse de réparation trop large | Autres identifiants en plus | Ignorés | Aucune |
| E01-REQ-17 | Élément absent de la réponse de réparation | Élément demandé non rendu | Reste en défaut, sans relecture ; compte pour une réparation | Aucune |
| E01-REQ-17 | Élément réparé refusé par le code | Citation inventée après réparation | Non relu, réparé à nouveau ou retiré | Aucune |
| E01-REQ-17 | Défaut persistant | Fausse source relue fausse 3 fois | 2 `repair`, élément absent, `removals` 1, section vide retirée, `ready` | Aucune |
| E01-REQ-17 | Fiche vide | Tous les éléments persistent en défaut | `failed`, raison avec le nombre, `removals` égal, ancienne `notes.json` intacte | Notification, code 1 |
| E01-REQ-16 | Relecture en panne | `is_error`, délai, hors schéma, ou défaut sur un identifiant non relu | `failed`, rien de publié, ancienne `notes.json` intacte | Notification, code 1 |
| E01-REQ-17 | Réparation en panne | Erreur de l'appel `repair` | Idem | Idem |
| OKR-2 | Tokens | Rédaction, relecture, réparation | `notes.status.json` garde chaque appel (`support: notes`, `step: notes|review|repair`), aussi en échec | Aucune |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/generation/steps/notes.ts` -- `writeChapter` / `prepareRequest` : un appel puis `checkNotes`. La boucle relecture/réparation s'insère ici ; même `cwd` (images du chapitre) et mêmes réglages de tours et de délai pour les trois appels.
- `src/generation/checks/notes.ts` -- `checkNotes` juge la réponse en bloc. À découper : contrôle d'un élément (défauts + élément écrit), contrôles eux-mêmes inchangés.
- `src/format/notes.ts` -- réponse de Claude et fiche ; y ajouter les réponses de relecture et de réparation. `element.ts` inchangé.
- `src/format/status.ts` -- `supportStatusSchema` : `removals` optionnel.
- `src/generation/config.ts`, `revisio.config.json` -- `steps.review` ; la réparation reprend `steps.notes`.
- `prompts/notes.md` -- dit qu'une source fausse rejette toute la fiche : à corriger.
- `tests/fixtures/claude.ts` -- `fakeClaude` : réponses par défaut pour `review` (aucun défaut) et `repair` (rien).
- `tests/generation/notes.test.ts` -- les refus attendaient `failed` au premier défaut.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/notes.ts`, `status.ts` -- réponses `review` et `repair`, `removals`.
- [x] `src/generation/checks/notes.ts` -- contrôle par élément, assemblage de la fiche sans les retraits.
- [x] `src/generation/steps/review.ts` (nouveau), `steps/notes.ts` -- boucle code, relecture, réparation, retrait.
- [x] `prompts/review.md`, `repair.md`, `notes.md`, `config.ts`, `revisio.config.json` -- consignes et réglages.
- [x] `tests/generation/`, `tests/fixtures/claude.ts` -- chaque ligne de la matrice.
- [x] `README.md` -- relecture, réparation, retraits.

**Acceptance Criteria:**
- E01-REQ-17: WHEN des réponses enregistrées gardent une fausse source à chaque relecture, the fiche publiée shall ne pas la contenir.
- OKR-3: WHEN une source fausse (citation réelle qui ne soutient pas l'affirmation) est injectée dans un chapitre réel, the relecture réelle shall la signaler.
- INV-1: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- La consigne de réparation est `notes.md` suivie de `repair.md` : mêmes règles de rédaction.
- Essai réel (Livre 4, 20 diapos, un chapitre) : rédaction 15 543 tokens de sortie, relecture 2 181, aucun défaut sur 69 éléments. Fausse source injectée : signalée, réparée (246), relue (233).

- Notes ajoutées aux tickets 1.10 (retraits après un échec) et 1.12 (tokens).

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 3 findings — high 0, medium 3, low 0, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Une affirmation fausse pouvait passer en `complement`, que la relecture ne confrontait à rien — `review.md` : un Complément qui contredit les diapos est `unsupported` ; `repair.md` : interdit d'y garder une affirmation fausse.
  - `[medium]` `[patch]` Consigne contradictoire pour les Corrections, qu'aucune source ne soutient par construction — `review.md` : confronter `statement` aux sources.
  - `[medium]` `[patch]` Appels écrits en fin de chapitre seulement : une interruption perdait leurs tokens (AD-10) — état écrit après chaque appel, test ajouté.

### 2026-12-23 — Review pass (follow-up)
- verdicts: 3 findings — high 0, medium 2, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Le `block` d'une Correction n'était confronté à rien : une affirmation fausse pouvait y passer — `review.md` : un `block` qui garde l'erreur ou contredit les diapos hors de `reason` est `unsupported` ; `repair.md` : interdit d'y garder une affirmation fausse.
  - `[medium]` `[patch]` Un Complément relu seul n'ouvrait aucune image, donc la contradiction d'un dessin passait — `review.md` : ouvrir toutes les diapos s'il y a un `complement` à relire.
  - `[low]` `[reject]` La section Verification du plan raconte une correction — constat sur le plan seul, sans défaut de code ; la section est réécrite à la version courante par cette passe.

## Design Notes

**Tours.** Tour 1 : le code juge chaque élément ; un appel `review` juge ceux qui passent (la fiche entière si aucun défaut de code). Tours suivants : mêmes contrôles sur les seuls éléments réparés. Un élément validé n'est plus revu ni réécrit. Après `maxRepairs` tours de réparation, les défauts restants sont retirés : chacun a alors eu exactement 2 réparations. Au plus 3 relectures et 2 réparations par chapitre, un appel chacune pour tous les éléments du tour.

**Positions.** Relecture et réparation voient les éléments sous la forme de la réponse de Claude (sources par position). Les identifiants `e1`, `e2`… sont attribués à la rédaction et conservés ; un retrait laisse un trou.

**Relecture.** `{ defects: [{ element, kind: "unsupported" | "false-source" | "visual-unconfirmed" | "unmarked-complement", reason }] }`. Réparation : `{ repairs: [{ id, element }] }`, `element` de même forme qu'à la rédaction (la nature peut changer).

**`removals`.** Retraits de la dernière tentative (AD-11), absent si elle s'arrête avant d'en décider.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`, ni `content/`

**Manual checks:**
- Hors des tests, script temporaire hors dépôt, sur une copie du plus petit `.pptx` du cours test en un chapitre : génération réelle, puis une fiche dont une source est faussée passée à la relecture réelle. Attendu : schémas acceptés, `ready`, l'élément faussé signalé.

## Auto Run Result

Status: built

**Summary:** chaque fiche est contrôlée par le code, relue par un appel Claude neuf, réparée 2 fois au plus ; ce qui reste en défaut est retiré et compté. La fiche échoue si rien ne reste, ou si la relecture ou la réparation échoue.

**Files changed:**
- `src/generation/steps/review.ts` -- boucle contrôles, relecture, réparation, retrait.
- `src/generation/steps/notes.ts` -- enchaînement, `removals`, appels écrits au fil de l'eau.
- `src/generation/checks/notes.ts` -- contrôle par élément et assemblage de la fiche.
- `src/format/notes.ts`, `status.ts` -- réponses de relecture et de réparation, `removals`.
- `src/generation/config.ts`, `revisio.config.json` -- étape `review`.
- `prompts/review.md`, `repair.md`, `notes.md` -- consignes.
- `tests/generation/review.test.ts`, `notes.test.ts`, `tests/fixtures/claude.ts` -- tests.
- `README.md` ; tickets 1.10 et 1.12 (notes).

**Review (quick lens, follow-up):** 3 findings.
- Patched: 2 (medium) : contrôle du `block` des Corrections, images ouvertes pour les Compléments.
- Deferred: none.
- Rejected: 1 (low) : formulation de la section Verification du plan, sans défaut de code.
- Follow-up review recommended: false.

**Verification:**
- `typecheck`, `lint`, `test` (217 passed, 1 real test skipped), `build`, `test:e2e` : code 0.
- `git status` : ni `cours/`, ni `work/`, ni `content/`.
- Appel réel hors tests, Livre 4 (20 diapos), réponse de rédaction injectée : la relecture signale `unsupported` sur une Correction au `block` faux et sur un Complément qui contredit la diapo 12 ; la réparation corrige les deux ; la relecture suivante ne signale rien ; `ready`, 0 retrait. Schémas de relecture et de réparation acceptés.

**Residual risks:**
- Peu de fautes injectées, et grossières : la détection d'une source subtilement fausse reste à mesurer (OKR-3).
- Aucun essai réel d'un Complément qui contredit seulement un dessin.
- OKR-2 : environ 17 700 tokens de sortie pour la rédaction et la relecture de ce chapitre, contre 9 000 supposés par AD-10.
- Le retrait après 2 réparations n'est prouvé que par des réponses enregistrées.
