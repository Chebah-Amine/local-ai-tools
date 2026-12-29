---
epic: epic-schemas-travailles
date: 2026-12-29
verdict: rejected
criteria: declared
headless: true
---

# Rétrospective E02 : schémas travaillés

## Résumé de l'épique

[E02](epic-schemas-travailles.md), stories 2.1 à 2.4 livrées par la PR #11 (`ede3d3c`, CI `check` et `e2e` au vert). La story 2.5 reste ouverte : le verdict machine est donc **rejeté**. Le code livré ne porte aucun constat bloquant.

| Ticket | État | Plage mesurée |
| --- | --- | --- |
| 2.1 Gras et styles ([plan](tickets/story-le-gras-dans-un-mot-s-affiche-et-les-styles-sont-ranges-par-ecran-plan.md)) | done | `9d97d18..852e534` |
| 2.2 Écriture contrôlée par le code ([plan](tickets/story-la-commande-generate-ecrit-les-schemas-d-un-chapitre-plan.md)) | done | `852e534..fe36be9` |
| 2.3 Vérification sur le rendu ([plan](tickets/story-chaque-schema-est-verifie-sur-son-rendu-avant-d-etre-publie-plan.md)) | done | `fe36be9..85822d8` |
| 2.4 Affichage ([plan](tickets/story-l-etudiant-voit-les-schemas-dans-la-fiche-plan.md)) | done | `85822d8..0beec0e` |
| Revue d'épique | | `0beec0e..372aa1f` |
| 2.5 Génération réelle et jugement ([story](tickets/story-l-etudiant-genere-les-schemas-du-cours-test-et-les-juge.md)) | **backlog** | aucune |

La fusion en squash a sorti les `baseline_revision` de l'historique de `HEAD`. Les plages viennent des commits d'origine, encore présents dans le dépôt local.

`tickets.py trace` : 25 exigences couvertes sur 25, OKR-1, 4, 5 et 6 rattachés, quatre plans liés. Aucun invariant déclaré dans le champ lu par `trace` (`declared_invariants` vide).

**Preuves lues** : épique, entrées, stories, plans, commits et volumes par fichier, PR #11, `.autopilot/review-E02.md` et `answers.md` (hors git), [travail reporté](../../deferred-work.md), [rétrospective E05](../epic-design-interface/epic-design-interface-retrospective.md), états et schémas du cours test dans `content/` (hors git). **Non lu** : transcriptions des sessions. Aucun dossier de run dans l'épique.

**Périmètre réduit** : les lentilles de `bmad-review` (adversariale, cas limites, trous de vérification) ont tourné dans la session, sans sous-agents, sur les étapes de génération, les contrôles, le format, l'adaptateur Edge, les consignes, `library.ts` et `chapter.ts`. Les composants d'écran, les styles, le serveur et les tests n'ont pas été relus ligne à ligne ; la revue d'épique du 2026-12-27 les couvre.

## Constats

### Vues d'ensemble

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| C1 | La comptabilité des statuts (`readyCalls`, `writeStatus`, `fail`, `record`) et la file de travail existent en double. La boucle contrôle, relecture, réparation aussi. E03 en ferait une troisième copie. | [`steps/diagrams.ts`](../../../../src/generation/steps/diagrams.ts), [`steps/notes.ts`](../../../../src/generation/steps/notes.ts), `steps/diagram-check.ts`, `steps/review.ts` ; plan 2.2, Design Notes | corriger avant la génération des QCM |
| C2 | `steps/diagrams.ts` fait 411 lignes, dont `writeChapter` en porte plus de la moitié. `styles/sheet.css` fait 753 lignes. | fichiers ; `review-E02.md` | corriger avec C1 (`diagrams.ts`), reporter (`sheet.css`) |
| C3 | Fiches, consignes de fiches et leur format inchangés. | `git diff 9d97d18..bb38058` vide sur ces fichiers ; `notes.json` réels datés du 2026-12-23 | accepter |

### Écarts à la spécification

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| S1 | La génération réelle a eu lieu : 4 chapitres `ready`, 3 schémas chacun, écrits le 2026-12-27. Le ticket 2.5 reste `backlog` : aucun jugement par chapitre, aucune grille d'OKR-6, aucun relevé de tokens consigné. | `content/*/diagrams.status.json`, `tickets.toml` | corriger (étudiant) |
| S2 | Le risque « consignes, liste SVG et seuils jamais confrontés à Claude » est levé sur ce cours : une rédaction et une relecture par chapitre, aucune réparation. | statuts réels ; `pr-E02.md` | accepter |
| S3 | Les schémas coûtent 77 454 tokens de sortie (rédaction 59 508, relecture 17 946), soit 54 % de plus que les 144 226 des fiches seules. Hors du score d'OKR-2. | `npm run tokens`, statuts | accepter, à noter dans 2.5 |
| S4 | Les constats mineurs de l'épique ne sont que dans un fichier hors git et dans la PR, pas dans le travail reporté. | `.autopilot/review-E02.md`, [travail reporté](../../deferred-work.md) | corriger |

### Défauts et trous de vérification

| # | Lentille | Constat | Source | Suite |
| --- | --- | --- | --- | --- |
| D1 | cas limites | Le code accepte un texte masqué par une forme, un texte réduit à `scale(0.1)` et une forme hors du cadre. Seule la relecture par Claude les couvre. | sonde sur `svgDefects` et `findLayoutDefects` avec Edge ; `checks/diagrams.ts` | reporter |
| D2 | adversariale | À 390 px, le texte d'un schéma est très petit et rien ne permet de l'agrandir. | capture sur vrai schéma ; `styles/sheet.css` | à juger dans 2.5 |
| D3 | adversariale | Tout échec de lancement d'Edge, même passager, vaut « Edge requis » et interrompt l'exécution. | `adapters/edge.ts` (`render`) | reporter |
| D4 | cas limites | Une publication partielle peut être remplacée par une publication partielle plus pauvre. | `steps/diagrams.ts` (`publish`) | reporter |
| D5 | cas limites | 0 schéma ou plus de `maxDiagrams` fait échouer le chapitre sans réparation. | `format/diagrams.ts` (`diagramsAnswerSchema`) | reporter |
| D6 | cas limites | Un schéma écarté à l'affichage ne laisse aucune trace : l'état reste « prêt ». | `ui/notes/chapter.ts` (`placeDiagrams`) | reporter |
| D7 | adversariale | Changer un contrôle du code ne fait ni redessiner ni recontrôler les schémas publiés : l'empreinte ne couvre que les entrées, les consignes et le format. | `checks/fingerprint.ts` | accepter |
| D8 | trou de vérification | Aucun test ne donne à l'interface un `diagrams.json` écrit par la génération : les parcours en écrivent un à la main. | `e2e/diagrams.spec.ts`, plan 2.4 | reporter (le contrôle réel ci-dessous passe) |
| D9 | trou de vérification | L'exemple SVG de la consigne n'est tenu par aucun test face à la liste fermée. Il passe aujourd'hui les contrôles du code et du rendu. | `prompts/diagrams.md`, sonde | corriger |
| D10 | trou de vérification | L'adaptateur Edge n'est testé que sur Windows, jamais en CI. | `tests/generation/edge.test.ts` | accepter (AGENTS.md) |

Les autres constats de `review-E02.md` (chapitres ignorés absents du bilan, réparation vide sans trace, libellés d'état d'une première publication partielle, `x **n**m`, reprise d'un Complément dans un dessin) restent ouverts ; ils n'ont pas été revérifiés, sauf leur présence dans ce fichier.

Vérifié et écarté : une notation ambiguë d'un chapitre à l'autre. Les fiches portent les mêmes notations : les schémas suivent le cours.

### Processus

| # | Leçon | Source |
| --- | --- | --- |
| P1 | Le blocage du rendu, le bac à sable d'Edge et la taille du SVG n'ont été traités qu'à la revue d'épique. Les contrats des stories ne fixaient aucune borne sur ce contenu produit par le modèle. | `372aa1f`, `review-E02.md`, plan 2.3 |
| P2 | L'étape humaine a été exécutée sans que son résultat revienne dans l'arbre des tickets, comme la grille d'OKR-6 d'E05. | S1 ; rétrospective E05, S1 |

## Vérification du comportement

Sur `ede3d3c`, Edge, Windows :

- `npm run typecheck` et `npm run lint` sans erreur ; `npm test` : 690 réussis, 1 ignoré ; `tests/generation/edge.test.ts` : 8 réussis ; `npm run test:e2e` : 59 réussis.
- Les 12 schémas réels : empreinte de fiche à jour, aucun défaut de citation, de SVG ni de mise en page au rendu.
- Les 12 rendus relus à l'œil : aucun texte coupé ni chevauché repéré. L'exactitude par rapport au cours n'a pas été jugée.
- Application sur les vraies fiches, à 1280 px en clair et 390 px en sombre : toutes les sections des quatre chapitres, 12 schémas affichés avec texte alternatif, aucun débordement horizontal, états « Schémas : prêt ». Une erreur console 404 à 1280 px, adresse non relevée.

Non vérifié : navigation au clavier sur les vraies fiches (couverte en e2e sur données synthétiques), lecteur d'écran, génération relancée (elle dépense l'abonnement).

## Suivi de la rétrospective précédente

| Action E05 | Responsable | Résultat |
| --- | --- | --- |
| A1 « Consigner la réponse de l'étudiant sur OKR-6 dans le plan 5.3 ou l'épique, sans remplir la grille à sa place. » | Sofia (PO) | aucune preuve trouvée (épique et plans d'E05 lus) |
| A2 « Afficher le gras placé dans un mot sans casser la règle des puissances (`x**2`), avec un test. » | Amelia (dev) | fait : `852e534`, `tests/ui/inline.test.ts` |
| A3 « Découper `app.css` par écran avant le premier écran d'E02. » | Amelia (dev) | fait : `852e534`, `src/ui/styles/` |
| A4 « Dans les stories d'interface, écrire les cas clavier et focus dans la matrice du plan, et faire relire l'accessibilité au niveau de la story. » | Sofia (PO) | fait pour 2.4 : ligne clavier de la matrice, note de la story, constat `alt` en revue |
| A5 « Écrire dans les conventions de test : après un changement d'adresse, les assertions Playwright réessaient. » | Amelia (dev) | aucune preuve trouvée dans `AGENTS.md` ni l'architecture ; seulement une note de la story 2.4 |

## Actions

Propositions, aucune appliquée.

| # | Action | Responsable | Constat |
| --- | --- | --- | --- |
| A1 | Terminer 2.5 : juger les schémas de chaque chapitre, remplir la grille d'OKR-6 en clair et en sombre, noter les tokens. La génération n'est pas à relancer. | Étudiant | S1, S3, D2 |
| A2 | Avant la génération des QCM, mettre en commun la comptabilité des statuts, la file de travail et la boucle de vérification, et découper `steps/diagrams.ts`. | Amelia (dev) | C1, C2 |
| A3 | Reporter les constats ouverts d'E02 dans `deferred-work.md`. | Sofia (PO) | S4 |
| A4 | Ajouter un test qui passe l'exemple SVG de `prompts/diagrams.md` dans `svgDefects`. | Amelia (dev) | D9 |
| A5 | Dans les stories qui traitent une sortie du modèle, écrire les bornes (taille, durée, isolement) dans le contrat. | Sofia (PO) | P1 |
| A6 | Pour toute story `hitl`, consigner la réponse de l'étudiant dans le ticket dès qu'elle est donnée, y compris une réponse partielle. | Orchestrateur | P2 |

## Décisions à enregistrer

Aucune. L'affichage par `<img>` et la publication partielle relèvent d'AD-8 et d'AD-9 ; les autres choix des plans sont faciles à défaire.

## Verdict : rejeté

Cause : la story 2.5 est inachevée (`pending_tickets` : 2.5).

| Critère « Done when » | Jugement | Preuve |
| --- | --- | --- |
| Schémas jugés suffisants sur au moins 70 % des chapitres (OKR-4) | non mesuré | aucun jugement consigné |
| Aucun schéma refusé n'est affiché | atteint | tests de publication ; 12 schémas réels acceptés et sans défaut au code |
| Quatre oui d'OKR-6 sur chaque écran livré, clair et sombre | non mesuré | grille non remplie |

## Questions ouvertes

- L'étudiant juge-t-il les schémas suffisants ? Sous 70 %, l'épique prévoit de rouvrir AD-8.
- Q1 de `.autopilot/questions.md` : 2.5 bloque-t-elle E03 ?

## Hypothèses

- « E02 » désigne le dossier `epic-schemas-travailles`.
- La rétrospective porte sur une épique inachevée : 2.5 (`backlog`) est le seul ticket ouvert ; aucun ticket n'est resté à `built`.
- Verdict rejeté imposé par ce ticket, sans décision humaine.
- Les fichiers de `content/` viennent de la commande de la story 2.5 ; qui l'a lancée n'est consigné nulle part.
- Aucun contenu de cours n'est repris ici, le dépôt étant public.
- Les suites et les actions A1 à A6 sont des propositions.
