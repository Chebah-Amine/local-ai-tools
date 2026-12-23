---
title: "La commande generate écrit la fiche sourcée d'un chapitre"
type: feature
ticket: '7'
created: '2026-12-23'
status: built
baseline_revision: 'cfc49b6313fd11a8c3458ac41571e73933b0e792'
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
deferred:
  - summary: >-
      Le seul chapitre réel mesuré dépasse le budget de tokens : OKR-2 risque de ne pas être tenu.
    evidence: |-
      20 diapos : 14 671 tokens de sortie dont 732 de réflexion, contre 9 000 par chapitre (AD-10). Baisser l'effort agirait peu. À trancher au ticket 1.12, après mesure du cours entier.
    location: >-
      prompts/notes.md, revisio.config.json
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E01-REQ-13, E01-REQ-14, E01-REQ-15, E01-REQ-18, E01-REQ-25, OKR-2, OKR-3, INV-1, INV-2, INV-3, INV-4, INV-6, INV-11

**Problem:** `generate` s'arrête au découpage : aucun chapitre n'a de fiche.

**Approach:** Après le découpage, chaque chapitre actif reçoit une fiche au format fixe de `src/format`, rédigée par Claude, contrôlée par le code (sources, citations, formules), puis écrite avec son état.

## Boundaries & Constraints

**Always:**
- INV-1 à INV-4 : chaque élément `course` et chaque Correction porte une source ; un Complément n'en porte pas ; l'énoncé du cours est gardé à côté de sa Correction.
- INV-6 : fiche dans la langue du cours, `fr` par défaut. INV-11 : chapitres et identifiants de diapos viennent de `course.json`.
- AD-1, AD-4, AD-5, AD-7 (étape code seule), AD-10, AD-11, AD-14 de la spine.
- Tout élément en défaut fait échouer le support du chapitre.
- Aucun test n'appelle le vrai Claude. Aucun paquet npm ajouté (`katex` est déjà là). Aucun contenu de cours dans le dépôt, rien d'écrit sous `cours/`.

**Never:**
- Modifier le découpage figé ou le format de `course.status.json`.
- Relecture, réparation, retrait (1.8) ; empreinte des entrées, saut d'une fiche `ready`, `--chapter`, `--support`, `--force`, verrou, parallélisme, poursuite après un échec (1.9) ; interface (1.10) ; score `tokens` (1.12).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-13 | Réponse conforme avec les six blocs | Cours à deux chapitres | Par chapitre : `notes.json` (`formatVersion`, identifiants d'éléments, sources en identifiants de diapo) et `notes.status.json` `ready` | Aucune |
| E01-REQ-13 | `--split-only` | Cours | Arrêt après le découpage, aucun appel de rédaction | Aucune |
| E01-REQ-13 | Chapitre retiré ou à diapos non contiguës | `course.json` figé | Retiré : rien ; sinon exactement les diapos de `chapters[].slides` | Aucune |
| E01-REQ-13 | Notes de l'étudiant | `notes/` avec `.md`, `.txt`, `.pdf` | Nom = identifiant de chapitre : ce chapitre ; nom = nom d'un document : ses chapitres ; sinon tout le cours | PDF illisible : échec avant tout appel de rédaction |
| E01-REQ-13 | Langue | `revisio.json` `language: "en"`, ou absent | La demande porte `en`, ou `fr` | Aucune |
| E01-REQ-15 | Citation inventée, absente de l'emplacement cité, ou manquante sans `visual` | Réponse | Élément en défaut | `failed`, aucun `notes.json`, code 1 |
| E01-REQ-15 | Citation à la casse ou aux espaces différents, ou `visual` sur une diapo | Réponse | Acceptée | Aucune |
| E01-REQ-15 | Diapo d'un autre chapitre, ou notes non rattachées | Réponse | Élément en défaut | `failed` |
| E01-REQ-13 | Formule refusée par KaTeX | Bloc formule | Élément en défaut | `failed` |
| E01-REQ-14 | `course` sans source, `complement` avec source, Correction sans raison | Réponse | Refusée | `failed` |
| E01-REQ-18 | Réponse hors schéma, `is_error`, délai dépassé | Une fiche valide existe | État `failed` avec la raison ; ancienne `notes.json` intacte | Une notification « supports échoués : 1 » sans découpage échoué ; arrêt, code 1 |
| E01-REQ-25 | Appel de rédaction, réussi ou non | Après un échec, puis après un succès | `notes.status.json` garde l'appel (`support: notes`, `step: notes`) ; il s'ajoute à ceux d'un état `failed`, remplace ceux d'un état `ready` | État illisible : échec sans appel, fichier gardé |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/format/course.ts` -- `courseSchema`, `Chapter` (`document`, `slides` = identifiants ; vide = retiré). Lecture seule.
- `src/format/status.ts` -- `claudeCallSchema` à réutiliser. Ajouter l'état d'un support.
- `src/generation/generate.ts` -- `generate`, `prepare` (rend les documents sans les chemins d'images : les ajouter), `summarizeFailures`/`reportFailure`, `CourseError`. `--split-only` est accepté sans effet : il doit arrêter après le découpage. `splitFailed` ne doit plus valoir `true` après le découpage. 380 lignes : la préparation peut passer dans son propre fichier.
- `src/generation/steps/files.ts` -- `readJson`, `writeJson` (temporaire puis renommage).
- `src/generation/steps/chapters.ts` -- `splitCourse` rend le `Course` figé. `steps/ask.ts` -- modèle d'appel Claude.
- `src/generation/ports.ts`, `adapters/claude.ts` -- `ClaudeClient.ask` (ne lève jamais, rend `call` même en échec ; `cwd` = seul dossier lisible). Inchangés.
- `src/generation/adapters/pdf.ts` -- `readText` ; exporter une lecture du texte seul pour les notes. Empreintes inchangées.
- `src/generation/config.ts`, `revisio.config.json` -- ajouter `steps.notes` (`opus`, `medium`).
- `tests/fixtures/claude.ts` -- `fakeClaude` répond par défaut au découpage : ajouter une fiche par défaut (un Complément) pour `step: "notes"`, et un `call` qui reprend `support` et `step`. `generate.test.ts` lance `generate` sans `--split-only`.
- `tests/fixtures/split-course.ts`, `pptx.ts`, `pdf.ts` -- cours synthétiques.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/element.ts`, `notes.ts`, `supports.ts`, `status.ts` -- blocs, source, élément, réponse de Claude et fiche, `SUPPORTS`, état d'un support.
- [x] `src/generation/checks/notes.ts` -- pur : citations, portée, KaTeX, identifiants ; rattachement des notes.
- [x] `src/generation/steps/student-notes.ts`, `adapters/pdf.ts` -- lecture de `notes/`.
- [x] `src/generation/steps/notes.ts`, `prompts/notes.md`, `config.ts`, `revisio.config.json` -- dossier de travail par chapitre, appel, contrôles, écriture.
- [x] `src/generation/generate.ts` -- enchaîner la rédaction, `--split-only`, bilan d'échec.
- [x] `tests/generation/`, `tests/fixtures/` -- chaque ligne de la matrice.
- [x] `README.md` -- fiches, `notes/`, fichiers écrits, `--split-only`, chaque exécution régénère toutes les fiches.

**Acceptance Criteria:**
- E01-REQ-13: WHEN `generate` tourne sur un cours synthétique avec faux `ClaudeClient`, chaque chapitre actif shall avoir une fiche dont les sources de diapo sont des identifiants de `course.json`.
- INV-11: WHEN la rédaction tourne, `course.json` shall rester identique octet pour octet.
- OKR-3: WHEN un chapitre réel est généré, 5 sources tirées de sa fiche shall dire ce que l'élément affirme.
- INV-6: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- La préparation des diapos est dans `steps/prepare.ts`.
- Un appel réel (`opus`, `medium`) sur un chapitre de 20 diapos : `ready` au premier essai en 98 s, 65 éléments, 70 sources dont 9 `visual`, 3 Corrections ; 5 citations et une source `visual` vérifiées contre les diapos.
- Ce chapitre a coûté 14 671 tokens de sortie (dont 732 de réflexion), au-dessus des 9 000 par chapitre que suppose AD-10 : à traiter avec le score `tokens` (1.12).

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 5 findings — high 0, medium 3, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[defer]` Tokens d'un chapitre réel au-dessus du budget d'OKR-2 — l'intention de ce ticket ne demande que de compter les tokens ; le seuil se juge au ticket 1.12, noté là-bas.
  - `[medium]` `[patch]` Erreur inattendue avant l'appel : l'état restait `ready` ou absent — état `failed` écrit, test ajouté.
  - `[low]` `[patch]` Erreurs en chaîne nue, contre la convention de la spine — `{ code, message }`, code de Claude conservé.
  - `[medium]` `[patch]` PDF de notes sans texte envoyé vide, sans message — ignoré et signalé, test ajouté.
  - `[low]` `[patch]` Notes non UTF-8 décodées en texte illisible — décodage strict et erreur nommant le fichier, tests ajoutés.

## Design Notes

**Formats.** Fiche : `{ formatVersion, sections: [{ title, elements }] }`. Élément : union stricte sur `nature` : `course { block, sources ≥ 1 }`, `complement { block }`, `correction { statement, sources ≥ 1, reason, block }` (`block` = version corrigée), plus `id` (`e1`, `e2`…) une fois écrit. Blocs sur `kind` : `paragraph {text}`, `list {items}`, `table {headers, rows}` (lignes à la largeur des en-têtes), `formula {latex}`, `definition {term, text}`, `pitfall {text}`. Source écrite : `{ document, location, slide?, quote?, visual? }` ; `slide` = identifiant pour `slide` et `slide-notes` ; pour `student-notes`, `document` = `notes/<fichier>`. La réponse de Claude cite `{location, slide: position, quote?, visual?}` ou `{location: "student-notes", file, quote}` : le document est celui du chapitre. La fabrique de l'élément est partagée entre les deux schémas.

**Citation.** Normalisation : NFC, espaces réduits, minuscules, apostrophe typographique = droite. Au moins 3 caractères. `visual` seulement sur `slide`.

**Dossier de travail.** `work/<slug>/chapters/<chapter-id>/` reçoit les images des diapos du chapitre (`slide-<position>.png`) ; c'est le `cwd`. Texte, notes de diapos et notes de l'étudiant passent par l'entrée standard. Chaque image lue peut coûter un tour : `maxTurns` = plafond configuré + nombre de diapos.

**Écriture.** Succès : `notes.json`, puis `notes.status.json` `{ formatVersion, state, reason?, calls }`. Échec : l'état seul. Les chapitres sont traités un par un, dans l'ordre de `course.json`.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`, ni `content/`

**Manual checks:**
- Un appel réel, hors des tests, sur un seul chapitre : script temporaire hors dépôt, cours temporaire avec une copie du plus petit `.pptx` du cours test et une plage `revisio.json` d'un seul chapitre. Attendu : Claude accepte le schéma, `notes.status.json` `ready` (ou défauts justifiés), 5 sources vérifiées contre les diapos.

## Auto Run Result

Status: built

**Summary:** après le découpage, `generate` écrit pour chaque chapitre actif une fiche au format fixe, sources, citations et formules contrôlées par le code, avec son état et les tokens de l'appel. `--split-only` s'arrête après le découpage.

**Files changed:**
- `src/format/element.ts`, `notes.ts`, `supports.ts`, `status.ts` -- élément, fiche, registre, état d'un support.
- `src/generation/checks/notes.ts` -- contrôles purs et rattachement des notes.
- `src/generation/steps/notes.ts`, `student-notes.ts` -- rédaction d'un chapitre, lecture de `notes/`.
- `src/generation/steps/prepare.ts`, `generate.ts` -- préparation déplacée, rédaction enchaînée.
- `src/generation/adapters/pdf.ts`, `config.ts`, `revisio.config.json`, `prompts/notes.md` -- texte d'un PDF, étape `notes`, consigne.
- `tests/generation/`, `tests/fixtures/claude.ts` -- tests.
- `README.md` ; tickets 1.9 et 1.12 (notes).

**Review (quick lens):** 5 findings.
- Patched (4: medium 2, low 2): état d'un échec inattendu, PDF sans texte, forme des erreurs, encodage des notes.
- Deferred (1, medium): budget de tokens.
- Rejected: none.
- Follow-up review recommended: false (chaque correction a son test ou passe le typecheck ; aucun risque précis non vérifié à nommer).

**Verification:**
- `typecheck`, `lint`, `test` (204 passed, 1 real test skipped), `build`, `test:e2e`: code 0.
- `git status`: ni `cours/`, ni `work/`, ni `content/`.
- Appel réel hors tests (`opus`, `medium`), avant les corrections de revue, qui ne touchent ni la consigne ni le schéma : copie du Livre 4 (20 diapos), `ready` au premier essai, 65 éléments, 70 sources dont 9 `visual` ; 5 citations et 1 source `visual` comparées aux images soutiennent leur élément.

**Residual risks:**
- Contrôle OKR-3 de l'étudiant à faire ; un seul chapitre réel essayé, le Livre 1 (44 diapos) non.
- Une seule source fausse fait échouer la fiche, sans réparation avant le ticket 1.8.
- Chaque `generate` régénère toutes les fiches jusqu'au ticket 1.9.
- KaTeX avec `trust` désactivé affiche `\href` en erreur sans le refuser.

