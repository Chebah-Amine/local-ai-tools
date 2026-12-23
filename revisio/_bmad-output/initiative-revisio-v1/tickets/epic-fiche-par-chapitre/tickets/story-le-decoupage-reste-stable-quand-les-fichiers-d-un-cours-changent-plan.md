---
title: "Le découpage reste stable quand les fichiers d'un cours changent"
type: feature
ticket: '6'
created: '2026-12-23'
status: built
baseline_revision: 'bb1bc3dc4e45c97734d2c76937a8815e868ed79f'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: true
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-09, INV-11

**Problem:** Dès qu'un fichier ou une plage change après le gel, `generate` échoue : il faut supprimer `content/<course-slug>/`, ce qui déplace des chapitres déjà révisés.

**Approach:** Le code aligne anciennes et nouvelles diapos par leurs empreintes et met `course.json` à jour ; Claude n'est appelé que pour les diapos ajoutées à un bord, les nouveaux documents et les redécoupages demandés (AD-15).

## Boundaries & Constraints

**Always:**
- INV-11 : une diapo inchangée garde son identifiant et son chapitre ; seuls `--resplit` ou une modification des plages de `revisio.json` la déplacent.
- AD-1, AD-10, AD-14, AD-15 de la spine. Un échec laisse `course.json` intact, marque `course.status.json` `failed` avec les documents en attente.
- Aucun test n'appelle le vrai Claude. Aucun paquet npm ajouté. Aucun contenu de cours dans le dépôt, aucun fichier de `content/<slug>/` supprimé, rien d'écrit sous `cours/`.

**Never:**
- `--force`, verrou, reprise, états par support (1.9) ; fiche (1.7) ; score `tokens` (1.12) ; interface ; journal.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-09 | Diapo inchangée | Fichier complété, renuméroté ou réenregistré | Même identifiant, même chapitre, position à jour, aucun appel | Aucune |
| E01-REQ-09 | Insertion interne | Diapos ajoutées ou modifiées entre deux diapos d'un chapitre | Elles rejoignent ce chapitre, aucun appel | Aucune |
| E01-REQ-09 | Aux bords | Ajout au début, à la fin ou entre deux chapitres | Un appel avec ces seules diapos ; rattachées à un voisin ou à un chapitre sans diapo, ou nouveaux chapitres ; les autres ne bougent pas | Réponse fautive : réparation, 2 au plus |
| E01-REQ-09 | Nouveau document | Un fichier ajouté | Détection pour ce seul document | Comme 1.5 |
| E01-REQ-09 | Renommage | Fichier renommé, ou noms décalés (`Livre 1` devient `Livre 2`) ; plus de la moitié des diapos de l'ancien partagées | Même document, mêmes chapitres, aucun appel | Aucune |
| E01-REQ-09 | Retrait | Chapitre ou document sans diapo restante | Chapitre retiré, nommé dans le terminal à chaque exécution, gardé dans `course.json` | Aucune |
| E01-REQ-09 | Retour | Toutes les diapos d'un chapitre retiré reviennent, à la suite et dans l'ordre | Même chapitre, mêmes identifiants de diapos, aucun appel | Retour partiel : diapos ajoutées ordinaires |
| E01-REQ-09 | `--resplit` | Cours découpé | Détection de tout le cours hors plages ; chaque chapitre reprend l'identifiant de l'ancien au plus grand recouvrement, une seule fois ; ancien sans repreneur : retiré | Échec : découpage précédent gardé |
| E01-REQ-09 | Plages modifiées | Plage ajoutée, déplacée ou retirée | Ce seul document est redécoupé (plages imposées, reste détecté), mêmes règles d'identifiants ; document entièrement couvert : aucun appel | Plage hors bornes : échec sans appel |
| E01-REQ-09 | Plages anciennes | Fichier modifié, `revisio.json` inchangé, plages décalées ou hors bornes | Plages non réappliquées, aucune erreur ; un titre modifié suit son chapitre | Aucune |
| E01-REQ-09 | Appel en échec | Placement ou détection refusé, ou `is_error` | `course.json` intact, documents en attente, tokens comptés | Code 1, « Découpage échoué. » |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/format/course.ts` -- `courseSchema`. À étendre : `documents[].removed` (diapos disparues `{id, position, fingerprint, chapter}`), `chapters[].lastSlides` (identifiants à la date du retrait ; `slides` vide seulement si retiré), `ranges` (plages appliquées `{document, firstSlide, lastSlide, chapter}`). Champs nouveaux avec défaut vide : `formatVersion` reste 1.
- `src/format/status.ts` -- `courseStatusSchema`. À étendre : `fullSplitStart` optionnel (index dans `calls` où commence le dernier découpage complet, AD-10).
- `src/generation/steps/chapters.ts` (443 lignes) -- `splitCourse`, `changedDocuments` et `applySettings` (à remplacer), `buildCourse`, `detect` (boucle de réparation à réutiliser pour le placement), `readSettings`, `readJson`/`writeJson`, `chapterSlides`. À découper en fichiers de moins de 300 lignes.
- `src/generation/checks/chapters.ts` -- `findCutDefects`, `toRanges`, `findRangeDefects`, `chapterIds`, `slideIds` (rendre l'unicité réservable contre des identifiants existants).
- `src/generation/generate.ts` -- `generate` (option `--resplit`, usage), `showChapters` (chapitres retirés à part).
- `prompts/chapters.md` -- détection, inchangée. Nouvelle consigne pour le placement.
- `src/generation/adapters/pptx.ts`, `pdf.ts` -- empreintes ; ne pas modifier.
- `tests/generation/chapters.test.ts` -- `addFile`, `deck`, `answerWith`, `cuts`, `chapters()` ; les cas « slides changed », « a document was added » et « ranges changed » décrivent l'ancien échec et deviennent les nouveaux comportements. `tests/fixtures/claude.ts` -- `fakeClaude`.

## Tasks & Acceptance

**Execution:**
- [x] `src/format/course.ts`, `status.ts` -- champs ci-dessus.
- [x] `src/generation/checks/align.ts` -- pur : appariement des documents, alignement des empreintes (plus longue sous-suite commune), retour des chapitres retirés, suites de diapos ajoutées.
- [x] `src/generation/checks/placement.ts` -- pur : contrôles de la réponse de placement, reprise des identifiants par recouvrement.
- [x] `prompts/chapters-added.md`, `src/generation/steps/` -- orchestration, appel de placement avec réparations, détection limitée aux documents à découper, écriture.
- [x] `src/generation/generate.ts` -- `--resplit`, chapitres retirés nommés.
- [x] `tests/generation/` -- chaque ligne de la matrice, faux `ClaudeClient`, `.pptx` synthétiques.
- [x] `README.md` -- comportement après changement et `--resplit`.

**Acceptance Criteria:**
- E01-REQ-09: WHEN une diapo est insérée dans un `.pptx` synthétique, `--split-only` shall afficher les mêmes chapitres et identifiants sans nouvel appel.
- E01-REQ-09: WHEN la même insertion est rejouée sur une copie d'un `.pptx` du cours test, placée dans un cours temporaire avec faux `ClaudeClient`, `generate` shall garder chaque identifiant sans appel de plus.
- INV-11: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- Orchestration dans `steps/update.ts`, construction dans `steps/build.ts`, appariement des documents dans `checks/match.ts`.
- « Chaque chapitre servi une fois » : une fois par suite, et une seule fois au total pour un chapitre sans diapo. Un voisin peut grandir des deux côtés.
- `--resplit` échoue sans appel si une plage de `revisio.json` nomme un fichier absent.
- Les candidats envoyés au placement portent aussi leur place (`previous`, `next`, `empty`).
- Un document disparu dont le nom est repris est rangé sous `<nom> (retiré)`.
- Notes ajoutées aux tickets 1.7 (chapitres retirés à ne pas générer) et 1.12 (`fullSplitStart`).

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 5 findings — high 0, medium 3, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Fusion de deux fichiers : des diapos inchangées perdent identifiant et chapitre — le document sans cible s'aligne sur les diapos libres du fichier de même nom (plus de la moitié), test ajouté.
  - `[medium]` `[patch]` Document disparu dont le nom est repris : mêlé au document survivant — rangé sous `<nom> (retiré)`, plages comprises, tests ajoutés.
  - `[low]` `[patch]` Un chapitre retiré par redécoupage reprend des diapos parties d'un autre chapitre — retour seulement si les diapos ont été retirées de ce chapitre, test ajouté.
  - `[low]` `[reject]` `course.json` de 1.5 avec plages, sans `ranges` : traité comme plages modifiées — 1.5 n'est pas fusionné dans `main`, aucun cours sur le poste n'a de `revisio.json` ; la correction ajoute des branches de migration.
  - `[medium]` `[patch]` `revisio.json` renommé après le fichier : redécoupage injustifié — la plage suit le fichier où est son chapitre, test ajouté.

## Design Notes

**Documents** : paires (ancien, présent) partageant (sous-suite commune) plus de la moitié des diapos de l'ancien, la plus grande d'abord, même nom à égalité ; puis les noms identiques restants ; le reste est disparu ou nouveau. Un ancien document disparu reste dans `documents` avec `slides: []`, après les présents, pour permettre son retour.

**Ordre des étapes** : apparier, aligner, rétablir les retirés, puis pour chaque suite ajoutée : entre deux diapos gardées d'un même chapitre, rattacher ; sinon placement. Documents à redécouper (nouveaux sans retour, plages modifiées, tous avec `--resplit`) : détection existante, sans placement.

**Placement** : un appel par exécution pour toutes les suites. Entrée : par suite, son numéro, le document, les diapos (position, titre, 200 caractères) et les candidats `{chapter, title}` : chapitre précédent, suivant, et chapitres sans diapo du document. Réponse : `{ parts: [{ run, firstSlide, chapter? , title? }] }`. Contrôles : chaque suite couverte dès sa première diapo, coupures croissantes dans la suite, exactement un de `chapter` ou `title`, candidat connu, chaque chapitre servi une fois, le précédent seulement en tête et le suivant seulement en queue.

**Plages modifiées** : comparer par document les couples `(firstSlide, lastSlide)` de `revisio.json` à `ranges`. Égaux : seuls les titres s'appliquent, au chapitre noté dans `ranges`, et les bornes ne sont pas vérifiées.

**Écriture** : `course.json` n'est écrit qu'une fois tous les appels réussis. Les identifiants nouveaux évitent tous ceux déjà attribués, retirés compris.

**`fullSplitStart`** : posé par un `--resplit` réussi ; les appels antérieurs restent enregistrés.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- script temporaire hors dépôt : insertion sur une copie d'un `.pptx` du cours test -- expected: identifiants gardés, aucun appel
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`, ni `content/`

## Auto Run Result

Status: built

**Summary:** `generate` reporte le découpage figé sur les diapos actuelles. Claude n'est appelé que pour les diapos ajoutées aux bords, les nouveaux documents et les redécoupages demandés (`--resplit`, plages modifiées).

**Files changed:**
- `src/format/course.ts`, `status.ts` -- `removed`, `lastSlides`, `ranges`, `fullSplitStart`.
- `src/generation/checks/align.ts`, `match.ts`, `placement.ts`, `ranges.ts` -- contrôles purs ; `chapters.ts` réserve les identifiants déjà donnés.
- `src/generation/steps/` -- orchestration, appels à Claude, réglages, écriture.
- `src/generation/generate.ts` -- `--resplit`, chapitres retirés.
- `prompts/chapters-added.md` -- consigne de placement.
- `tests/generation/` -- `split-changes.test.ts` ; anciens cas « découpage périmé » remplacés.
- `README.md` ; tickets 1.7 et 1.12 (une note chacun).

**Review (quick lens):** 5 findings.
- Patched (4: medium 3, low 1): merged files, reused file name, revived resplit chapter, late rename in `revisio.json`.
- Deferred: none.
- Rejected (1, low): `course.json` written by 1.5 with ranges is split again once; unreleased format, no such course exists, fix needs migration branches.
- Follow-up review recommended: true. The patches to document pairing and applied ranges (shelved `(retiré)` names) were not reviewed again.

**Verification:**
- `typecheck`, `lint`, `test` (168 passed, 1 real test skipped), `build`, `test:e2e`: code 0.
- Copy of the test course, fake Claude and renderer: one slide inserted, 122 to 123 slides, same chapters, every slide id kept, no new call.
- `git status`: nothing under `cours/`, `work/`, `content/`.

**Residual risks:**
- The placement prompt has never run against the real Claude.
- The ticket's manual check with real PowerPoint export (`--split-only` on a re-saved deck) was not run.
- A retired one-slide chapter with generic content could come back on an identical slide added elsewhere.

