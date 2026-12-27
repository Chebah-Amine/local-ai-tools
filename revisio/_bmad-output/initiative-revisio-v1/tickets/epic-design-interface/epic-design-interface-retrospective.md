---
epic: epic-design-interface
date: 2026-12-27
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Rétrospective E05 : design de l'interface

## Résumé de l'épique

[E05](epic-design-interface.md), livrée par la PR #10 (`8b17140`, CI `check` et `e2e` au vert). Aucun ticket inachevé, aucun resté à `built`.

| Ticket | État | Plage mesurée |
| --- | --- | --- |
| 5.1 Cours et chapitres ([plan](tickets/story-les-cours-et-les-chapitres-s-affichent-dans-le-nouveau-design-plan.md)) | done | `e651c91..c8efb2a` |
| 5.2 Fiche section par section ([plan](tickets/story-l-etudiant-revise-une-fiche-section-par-section-dans-le-nouveau-design-plan.md)) | done | `c8efb2a..8b1ecf3` |
| 5.3 Écran étroit et transitions ([plan](tickets/story-l-etudiant-revise-au-telephone-avec-les-transitions-et-juge-les-ecrans-plan.md)) | done | `8b1ecf3..1ec421e` |
| Revue d'épique et correctif de CI | | `1ec421e..64f7adb` |

La fusion en squash a sorti les `baseline_revision` de l'historique de `HEAD`. Les plages viennent des commits d'origine, encore présents dans le dépôt local.

`tickets.py trace` : 16 exigences couvertes sur 16, OKR-5 et OKR-6 rattachés, les trois plans liés. L'épique ne déclare aucun invariant dans le champ lu par `trace` (`declared_invariants` vide).

**Preuves lues** : épique, entrées, stories, plans, commits et volumes par fichier, PR #10, rapports finaux de la revue d'épique et du correctif de CI, `.autopilot/review-E05.md`, `.autopilot/answers.md` (hors git), [travail reporté](../../deferred-work.md). **Non lu** : transcriptions des sessions de construction. Aucun dossier de run dans l'épique.

**Périmètre réduit** : la revue du diff (adversariale, cas limites, trous de vérification) a été faite dans la session de rétrospective, sans sous-agents `bmad-review`, sur `App.tsx`, `transition.ts`, `SheetScreen.tsx`, `chapter.ts` et le diff de `server.ts` et `library.ts`. `Notes.tsx`, `app.css` et les écrans n'ont pas été relus ligne à ligne ; la revue d'épique du même jour les couvre.

## Constats

### Architecture et structure

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| C1 | `app.css` atteint 1243 lignes, presque toutes ajoutées par E05 (405, 465 puis 339 par ticket). E02 à E04 ajouteront leurs écrans au même fichier. | `src/ui/app.css`, plages ci-dessus | corriger avant E02 |
| C2 | La fiche importe `SupportLine` depuis le module d'écran `CourseChapters.tsx`. Le découpage de l'adresse (`parseAddress`) est dans `transition.ts`. | `src/ui/notes/SheetScreen.tsx:2`, `src/ui/transition.ts` | reporter |
| C3 | Le point de rupture `899px` est écrit dans le CSS sans test qui le lie à `design.ts` ; seul `640px` en a un. | `src/ui/app.css:1072`, `tests/ui/design.test.ts:152` | reporter |
| C4 | `e2e/design.spec.ts` recopie des aides de `e2e/support.ts` (`rgb`). | `e2e/design.spec.ts:5`, `e2e/support.ts:5` | reporter |

Aucun changement de format, de consigne ni de génération : sous `src/`, seuls `format/design.ts`, `server/` et `ui/` changent (E05-REQ-15, `e651c91..64f7adb`). Le serveur reste en lecture seule.

### Écarts à la spécification

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| S1 | La grille d'OKR-6 est vide alors que 5.3 est `done`. La seule trace de la réponse de l'étudiant est une phrase globale (« the new design is good (all screens) »), dans un fichier hors git. Elle ne détaille ni les quatre critères ni les deux thèmes. | [plan 5.3](tickets/story-l-etudiant-revise-au-telephone-avec-les-transitions-et-juge-les-ecrans-plan.md), `.autopilot/answers.md` | corriger (consigner) |
| S2 | La requête `?optional` (204 pour un fichier absent) ne figure pas dans l'architecture. | `src/server/server.ts`, plan 5.2 (Design Notes) | reporter |
| S3 | Le `deferred` du plan 5.1 (défilement conservé) est résolu par `transition.ts` et reste noté ouvert. | plan 5.1, `src/ui/transition.ts` | accepter |

### Défauts

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| D1 | Sur une vraie fiche, `**C**omprendre` s'affiche avec ses astérisques (chapitre 3, section 3). `parseInline` refuse un marqueur suivi d'une lettre. La règle date d'E01 (`94e5a57`), pas d'E05. | `src/ui/notes/inline.ts:6`, balayage des vraies fiches | corriger |
| D2 | Sommaire ouvert puis fenêtre élargie : le popover reste ouvert et invisible. | `SheetScreen.tsx` (`PhoneBar`), reproduit à 1200 px | reporter |
| D3 | `document.title` reste « Revisio » sur tous les écrans. | `index.html:6`, observé | reporter |
| D4 | Les titres de cours et de chapitres des listes sont rendus sans `Inline`. | `CourseChapters.tsx:63`, `:96`, `CourseList.tsx:31` | reporter |
| D5 | La fiche attend la lecture du chapitre suivant avant de s'afficher. | `src/ui/notes/chapter.ts` (`loadChapter`) | reporter |
| D6 | Les listes de cours journalisent des 404 en console sur les données synthétiques (fichiers de support absents). Ces écrans ne demandent pas `?optional`. | contrôle de comportement, `src/ui/library.ts` (`readSupport`) | reporter |

Les autres constats mineurs de `.autopilot/review-E05.md` (focus du sommaire, recentrage du rail, sémantique des tableaux au téléphone, annonce du chargement) n'ont pas été revérifiés. L'en-tête `frame-ancestors` est déjà dans [le travail reporté](../../deferred-work.md).

### Processus

| # | Leçon | Source |
| --- | --- | --- |
| P1 | Les revues `quick` des trois stories ont relevé un seul constat moyen au total ; la revue d'épique en a ensuite corrigé 9 (focus perdu, formules au clavier, tests manquants). | plans, Review Triage Log et Code Review |
| P2 | Après un changement d'adresse, la transition de vue met le DOM à jour en différé. La CI a échoué sur ce point ; une sonde de cette rétrospective aussi. | `64f7adb`, rapport du correctif de CI |

## Vérification du comportement

Sur `17e9c07`, Edge, Windows :

- `npm run typecheck` et `npm run lint` sans erreur ; `npm test` : 516 réussis, 1 ignoré ; `npm run test:e2e` : 52 réussis.
- Parcours sur les données synthétiques et sur les vraies fiches (cours, chapitres, fiche), à 1280 px en clair et 390 px en sombre : flèches, « Précédent », adresse hors bornes, carte « chapitre suivant », sommaire, changements d'adresse rapprochés, chapitre inconnu. Aucun débordement horizontal relevé.
- Balayage de toutes les sections des quatre vraies fiches aux deux largeurs : seul D1.
- Captures relues : chapitres (clair), fiche (clair et sombre), sommaire au téléphone.

Non vérifié : Chromium en local (la CI le couvre), l'aspect des animations à l'œil, un lecteur d'écran réel.

## Suivi de la rétrospective précédente

Rien à suivre : [E01](../epic-fiche-par-chapitre/epic-fiche-par-chapitre.md) n'a pas de fichier de rétrospective.

## Actions

Propositions, aucune appliquée.

| # | Action | Responsable | Constat |
| --- | --- | --- | --- |
| A1 | Consigner la réponse de l'étudiant sur OKR-6 dans le plan 5.3 ou l'épique, sans remplir la grille à sa place. | Sofia (PO) | S1 |
| A2 | Afficher le gras placé dans un mot sans casser la règle des puissances (`x**2`), avec un test. | Amelia (dev) | D1 |
| A3 | Découper `app.css` par écran avant le premier écran d'E02. | Amelia (dev) | C1 |
| A4 | Dans les stories d'interface, écrire les cas clavier et focus dans la matrice du plan, et faire relire l'accessibilité au niveau de la story. | Sofia (PO) | P1 |
| A5 | Écrire dans les conventions de test : après un changement d'adresse, les assertions Playwright réessaient. | Amelia (dev) | P2 |

## Décisions à enregistrer

Aucune. `?optional` est facile à défaire ; les jetons de design relèvent déjà d'AD-16.

## Verdict : accepté avec points ouverts

| Critère « Done when » | Jugement | Preuve |
| --- | --- | --- |
| Quatre oui sur chaque écran d'E01, clair et sombre | atteint sur parole globale | réponse du 2026-12-27 (S1) |
| Direction choisie avant tout code (OQ-8) | atteint | direction B notée dans l'épique ; `6773aab` et `787d3c0` précèdent `c8efb2a` |
| Écrans existants au nouveau design, sans régénérer les fiches | atteint | diff sans changement de génération ; fiches du 2026-12-23 affichées |

OKR-5 (chapitres révisés entièrement dans Revisio) n'est pas mesuré : aucun constat de l'étudiant à ce jour.

Restent ouverts : A1 à A5 et les constats reportés. La story 1.12 (E01, validation des fiches) est reportée par l'étudiant après les épiques et ne compte pas dans E05.

## Questions ouvertes

Si l'étudiant répond « non » à un critère précis, sur un écran et un thème, ce « non » devient un bug et le premier critère n'est plus atteint.

## Hypothèses

- « epic E05 » désigne le dossier `epic-design-interface`.
- La phrase globale de l'étudiant vaut les quatre oui d'OKR-6 sur tous les écrans et les deux thèmes.
- Le verdict est rendu par la machine, sans décision humaine sur cette rétrospective.
- Les suites « corriger », « reporter », « accepter » et les actions A1 à A5 sont des propositions.
