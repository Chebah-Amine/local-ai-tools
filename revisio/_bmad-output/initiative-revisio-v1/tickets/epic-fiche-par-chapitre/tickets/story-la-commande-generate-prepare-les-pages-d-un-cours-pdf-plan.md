---
title: "La commande generate prépare les pages d'un cours PDF"
type: feature
ticket: '3'
created: '2026-12-23'
status: built
baseline_revision: 'b4a9c4f52d4f03c8abcd5f8ef86ab869a2edd759'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: ['quick']
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md']
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E01-REQ-04, INV-8

**Problem:** `generate` ignore les `.pdf` : un cours fourni en PDF n'est pas préparé.

**Approach:** Préparer chaque `.pdf` à la racine du cours comme un `.pptx`, avec `unpdf` et `@napi-rs/canvas`, sans PowerPoint : texte, image PNG et empreinte de chaque page dans `work/<course-slug>/`.

## Boundaries & Constraints

**Always:**
- INV-8 : les sources des cours restent hors du dépôt git, qui est public. Tests sur des PDF synthétiques construits en mémoire.
- `cours/` est lu, jamais écrit.
- La préparation des `.pptx` ne change pas (sortie et empreintes).
- Même forme d'entrée dans `slides.json` pour les deux formats.
- Aucune nouvelle dépendance ; CI verte sous Linux, où les tests PDF tournent.

**Never:**
- Notification (1.4), découpage, `course.json`, identifiants de diapo, `revisio.json` (1.5), alignement des empreintes (1.6).
- OCR, mot de passe, appel à Claude, schémas dans `src/format`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E01-REQ-04 | Extraction | PDF synthétique de 3 pages, sans PowerPoint | 3 entrées (`position`, `text`, `fingerprint`, `image` ; `title` et `notes` vides, `hidden` faux) et 3 PNG, code 0 | Aucune |
| E01-REQ-04 | Ordre | `Livre 10.pdf`, `Livre 2.pptx`, `Livre 3.PDF` | Ordre `Livre 2`, `Livre 3`, `Livre 10` | Aucune |
| E01-REQ-04 | Insertion | Page ajoutée au début, numéros imprimés en pied de page décalés | Empreinte identique pour chaque autre page | Aucune |
| E01-REQ-04 | Changement | Texte ou dessin d'une page modifié | L'empreinte de cette page change | Aucune |
| E01-REQ-04 | Illisible | `.pdf` corrompu | Fichier nommé, code non nul | `work/` garde la préparation précédente |
| E01-REQ-04 | Cours vide | Ni `.pptx` ni `.pdf` | Raison affichée, code non nul | Rien écrit |

</intent-contract>

## Code Map

Chemins relatifs à `revisio/`.

- `src/generation/generate.ts` -- `readDocuments` filtre `.pptx` (ignore `~$`, ordre `naturalOrder`) et lit tout avant d'écrire ; `renderDocument` copie puis appelle `SlideRenderer` ; `prepare` construit `slides.json` et publie. Réutiliser : `CourseError`, dossier temporaire, `publish`.
- `src/generation/adapters/pptx.ts` -- type `Slide`, forme de `ReadResult` (union `{ ok, value | error }`) à suivre. Ne pas modifier sa logique.
- `src/generation/ports.ts`, `main.ts`, `adapters/powerpoint.ts` -- inchangés : le PDF n'a pas besoin de port, `unpdf` tourne en CI.
- `node_modules/unpdf` (3.1.0, README) -- `getDocumentProxy`, `extractText`/`extractTextItems`, `renderPageAsImage` avec `canvasImport: () => import('@napi-rs/canvas')`. PDF.js s'approprie les octets : passer une copie. `verbosity: 0`. Détruire par `pdf.loadingTask.destroy()`.
- `tests/fixtures/pptx.ts`, `tests/generation/generate.test.ts` -- `buildPptx`, `fakeRenderer`, `addCourse`, `snapshot`.

## Tasks & Acceptance

**Execution:**
- [x] `src/generation/adapters/pdf.ts` -- lire un `.pdf` : pour chaque page, texte, PNG et empreinte ; union d'erreur `unreadable-pdf` (fichier corrompu, protégé ou sans page).
- [x] `src/generation/generate.ts` -- accepter `.pptx` et `.pdf` dans le même ordre naturel ; écrire les PNG des pages sous `document-N/<position>.png` ; messages (aucun `.pptx` ni `.pdf` ; sans PowerPoint, mettre le PDF à la place du `.pptx`).
- [x] `tests/fixtures/pdf.ts` -- construire des PDF synthétiques en mémoire (texte, pied de page numéroté, rectangle).
- [x] `tests/generation/pdf.test.ts`, `tests/generation/generate.test.ts` -- chaque ligne de la matrice.

**Acceptance Criteria:**
- E01-REQ-04: WHEN `npm run generate -- <slug>` tourne sur un cours PDF synthétique de 3 pages placé dans `cours/`, `work/<slug>/` shall contenir un texte et une image PNG par page, et la commande shall sortir avec le code 0.
- E01-REQ-04: WHEN le `.pdf` est corrompu, la commande shall afficher son nom et sortir avec un code non nul.
- INV-8: WHEN la commande a tourné, `git status` shall ne montrer aucun fichier issu du cours.
- E01-REQ-04: WHEN `typecheck`, `lint`, `test`, `build` et `test:e2e` tournent, chaque commande shall sortir avec le code 0.

## Implementation Notes

- `pdfjs-dist` absent : les polices non embarquées sont prises sur le système, leur rendu (donc l'empreinte) dépend du poste.

## Plan Change Log

## Review Triage Log

### 2026-12-23 — Review pass
- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Un fragment numérique d'une ligne en marge (« Résultat : » puis `42` en gras) était retiré du texte et de l'empreinte — un numéro n'est retiré que si aucun autre texte ne le touche sur sa ligne ; deux tests ajoutés.
  - `[low]` `[reject]` La bande effacée sur toute la largeur cache un dessin modifié à la hauteur du numéro — limité à la ligne de pied de page, rare ; effacer la seule boîte du numéro rendrait l'empreinte sensible à sa largeur (9, 10) et demande une règle de plus.

## Design Notes

**Numéro imprimé** (AD-15) : un élément de texte de la marge haute ou basse (10 % de la hauteur) réduit à un numéro (`7`, `7 / 12`, `Page 7`) est retiré du texte. Avant l'empreinte, la bande horizontale qui le contient est effacée du rendu, sur toute la largeur.

**Empreinte** : SHA-256 du texte et des pixels de la page rendue, numéro effacé. Ni position, ni nom de fichier. Le PNG écrit garde le numéro. Limite : une montée de version de `unpdf` ou du canvas peut changer les empreintes.

**Image** : rendu à l'échelle 2.

**`slides.json`** : les pages PDF y sont des `slides`, pour que les étapes suivantes n'aient qu'une forme à lire. Le titre reste vide : un PDF n'en déclare pas.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm test && npm run build && npm run test:e2e` -- expected: code 0
- `npm run generate -- <cours PDF synthétique temporaire>` -- expected: code 0, un PNG et une entrée par page ; supprimer ensuite ce dossier de `cours/` et `work/`
- `git status --porcelain` -- expected: ni `cours/`, ni `work/`

## Auto Run Result

Status: built

**Summary:** `generate` prépare les `.pdf` comme les `.pptx`, sans PowerPoint : texte, PNG et empreinte de chaque page dans `work/<course-slug>/`.

**Files changed:**
- `src/generation/adapters/pdf.ts` -- lecture des PDF et empreinte.
- `src/generation/generate.ts` -- `.pptx` et `.pdf` dans le même ordre naturel ; messages.
- `tests/fixtures/pdf.ts`, `tests/generation/pdf.test.ts`, `tests/generation/generate.test.ts` -- PDF synthétiques et matrice.

**Review (quick lens):** 2 findings.
- Patched (1 medium): numeric fragment of a margin line removed from the text.
- Rejected (1 low): full-width erased band hides a drawing change on the number's line (footer only, rare; erasing only the box would make the fingerprint depend on the number's width).
- Deferred: none.
- Follow-up review recommended: false.

**Verification:**
- `typecheck`, `lint`, `test` (62 tests), `build`, `test:e2e`: passed.
- `generate` on a temporary synthetic 3-page PDF course: code 0, 3 PNG, 3 entries; course removed afterwards; `git status` shows no course file.

**Residual risks:**
- Linux CI has not run; non-embedded fonts come from the system, so rendering and fingerprints can differ between machines or after an `unpdf` or canvas upgrade.
- A printed number is removed only when it stands alone: « Cours X - 7 » as one item, or touching « Page » and « 7 » items, still shift fingerprints after an insertion.
- A lone number in a margin (a year in a header) is removed from the text.
- Only synthetic PDFs were tried.
