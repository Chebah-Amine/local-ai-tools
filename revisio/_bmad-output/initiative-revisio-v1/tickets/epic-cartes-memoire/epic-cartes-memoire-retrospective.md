---
epic: epic-cartes-memoire
date: 2026-12-29
verdict: rejected
criteria: declared
headless: true
---

# Rétrospective E04 : cartes mémoire

## Résumé de l'épique

[E04](epic-cartes-memoire.md), stories 4.1 et 4.2 livrées par la PR #14 (`5acdf07`), CI `check` et `e2e` au vert. La story 4.3 reste ouverte : le verdict machine est donc **rejeté**. Le code livré ne porte aucun constat bloquant. E04 est la dernière épique de la carte.

| Ticket | État | Plage mesurée |
| --- | --- | --- |
| 4.1 Génération vérifiée ([plan](tickets/story-la-commande-generate-ecrit-les-cartes-verifiees-d-un-chapitre-plan.md)) | done | `c3faf73..676e681` |
| 4.2 Écran des cartes ([plan](tickets/story-l-etudiant-revise-les-cartes-d-un-chapitre-plan.md)) | done | `676e681..5e96e8d` |
| Revue d'épique | | `5e96e8d..43baaed` |
| 4.3 Génération réelle et jugement ([story](tickets/story-l-etudiant-genere-les-cartes-du-cours-test-et-les-juge.md)) | **backlog** | aucune |

La fusion en squash a sorti les `baseline_revision` de l'historique de `HEAD`. Les plages viennent des commits d'origine, présents dans le dépôt local.

`tickets.py trace` : 40 exigences couvertes sur 40, OKR-1, 2, 5 et 6 rattachés, deux plans liés (4.3 n'en a pas). Aucun invariant déclaré dans le champ lu par `trace` (`declared_invariants` vide).

**Preuves lues** : épique, entrées, plans 4.1 et 4.2, story 4.3, début de la story 4.1, `.memlog.md`, commits et volumes par fichier, PR #14, `.autopilot/review-E03.md`, `review-E04.md` et `answers.md` (hors git), [travail reporté](../../deferred-work.md), [rétrospective E03](../epic-qcm/epic-qcm-retrospective.md), sortie de `npm run tokens` sur le cours test. **Non lu** : transcriptions et journaux des sessions, story 4.2. Aucun dossier de run dans l'épique.

**Périmètre réduit** : les lentilles de `bmad-review` n'ont pas été relancées. Relecture dans la session, sans sous-agents, des contrôles, des étapes de génération des supports dérivés, du score, de l'écran des cartes et de deux consignes. Les styles, `DESIGN.md` et les tests n'ont pas été relus ; la revue d'épique (quatre lentilles et audit de sécurité) les couvre.

## Constats

### Vues d'ensemble

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| C1 | Génération : QCM et cartes partagent un seul cycle, chacun n'en étant qu'une description (`cards.ts`, 48 lignes). E04-REQ-17 est tenu. | `676e681`, `steps/derived.ts`, `steps/derived-check.ts` | accepter |
| C2 | Interface : l'écran des QCM et celui des cartes partagent disposition, pied de sources, étapes et stockage. Aucun import de `ui` ou `format` vers `generation` ou `server`. | `5e96e8d`, `ui/screens/`, `ui/progress.ts` | accepter |
| C3 | La règle « fiche citable » et la lecture des supports dérivés sont écrites deux fois. | `ui/library.ts`, `ui/notes/chapter.ts` | reporter |
| C4 | `styles/sheet.css` fait 767 lignes. | fichier | reporter |

### Écarts à la spécification

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| S1 | Aucune carte réelle : les consignes n'ont jamais tourné sur Claude et E04-REQ-37 à 40 ne sont pas commencées. | `npm run tokens` (0 carte), story 4.3 | corriger (étudiant) |
| S2 | La story 4.3 attend la 3.4 : un QCM réel existe pour un chapitre sur 4 (4 420 tokens de sortie, 17 questions). Il reste 35 080 tokens sous le seuil Passable pour les 3 autres QCM et toutes les cartes. | `npm run tokens`, E04-REQ-39 | accepter, entrée de 4.3 |
| S3 | Sur le cours test, le score annonce que l'interface a changé pendant la génération. OKR-1 et le premier critère « Done when » se mesurent donc sur un deuxième cours. | `npm run tokens`, ligne OKR-1 | corriger (étudiant) |

### Défauts et trous de vérification

Aucun défaut nouveau. Les constats ci-dessous viennent de la revue d'épique et ont été retrouvés dans le code.

| # | Lentille | Constat | Source | Suite |
| --- | --- | --- | --- | --- |
| D1 | cas limites | Une fiche de Compléments dont la mise à jour a échoué est masquée par l'interface, mais le score attend ses QCM et cartes. | `steps/score.ts`, `ui/library.ts` | reporter |
| D2 | cas limites | Deux rectos différant par la seule ponctuation passent ; un doublon de sens entre une carte réparée et une carte acceptée aussi. | `checks/cards.ts`, `steps/verify.ts` | reporter |
| D3 | cas limites | « Aucun numéro de diapo » n'est contrôlé ni par le code ni par la relecture. | `prompts/cards.md`, `prompts/cards-review.md` | à juger dans 4.3, reporter |
| D4 | adversariale | Pas de retour sur un jugement ni de redémarrage en cours de série. | `ui/cards/CardsScreen.tsx` | à juger dans 4.3, reporter |
| D5 | trou de vérification | Le verso peut être annoncé deux fois ; aucun essai avec un lecteur d'écran. | `ui/cards/CardsScreen.tsx`, plan 4.2 | reporter |
| D6 | adversariale | L'appel à Claude accorde l'outil `Read`, limité à un dossier vide, à des étapes qui n'en ont pas besoin. | `generation/adapters/claude.ts` | reporter |

Les autres constats mineurs d'E03 et d'E04 sont dans le [travail reporté](../../deferred-work.md).

### Processus

| # | Leçon | Source |
| --- | --- | --- |
| P1 | Les trois épiques de supports s'arrêtent à la même marche : le code est livré, l'étape humaine de génération et de jugement ne l'est pas (2.5, 3.4, 4.3). La qualité des consignes reste non éprouvée tant que ces étapes attendent. | `tickets.py status`, rétrospectives E02 et E03 |
| P2 | La revue d'épique a encore corrigé ce que les revues de story avaient laissé : barre d'étapes débordant sur une longue série, texte fait de seuls marqueurs accepté. | `43baaed` |

## Vérification du comportement

Sur `5acdf07`, Windows :

- `npm run typecheck`, `npm run lint` et `npm run build` sans erreur (Vite signale un bloc de plus de 500 ko) ; `npm test` : 864 réussis, 1 ignoré ; `npm run test:e2e` : 100 réussis, sur données synthétiques.
- `npm run tokens` sur le cours test : cartes comptées à 0, « sans verdict (supports manquants) ».

Non vérifié : parcours manuel de l'application, lecteur d'écran, génération réelle (elle dépense l'abonnement), deuxième cours.

## Suivi de la rétrospective précédente

| Action E03 | Responsable | Résultat |
| --- | --- | --- |
| A1 « Terminer 3.4 : juger le chapitre généré, générer les 3 autres avec `--support quiz` sans `--force`, juger chacun, remplir la grille d'OKR-6, noter tokens et nombre de questions. » | Étudiant | non fait : 3.4 est `backlog` |
| A2 « Écrire dans l'architecture le modèle par étape : `sonnet` pour `quiz`, `opus` pour sa relecture. » | Winston (architecte) | fait : arch-spine, ligne « Modèle et effort, par étape » |
| A3 « Reporter les constats ouverts d'E02 et d'E03 dans `deferred-work.md`. » | Sofia (PO) | fait : `676e681` |
| A4 « Dans les stories d'E04 : essai des cartes sur un chapitre (modèle, tokens, jugement) avant la génération complète ; règles de qualité dans la consigne ; relecture `opus` ; budget de tokens tiré du reste laissé par les QCM. » | Sofia (PO) | fait : E04-REQ-15, 16, 37 et notes de 4.3 ; l'essai lui-même reste à faire |
| A5 « Quand un modèle ou un effort change, consigner la comparaison (modèles, tokens, critère de jugement) dans le ticket ou la PR, sans contenu de cours. » | Orchestrateur | écrite dans E04-REQ-40 ; aucun changement depuis |
| A6 « Dans les contrats d'E04, traiter la fraîcheur et le chapitre fait de seuls Compléments pour le score comme pour l'écran. » | Sofia (PO) | fait : E04-REQ-20, 21, 32, 34 ; reste le cas D1 |

## Actions

Propositions, aucune appliquée.

| # | Action | Responsable | Constat |
| --- | --- | --- | --- |
| A1 | Terminer 3.4, puis 4.3 : essayer les cartes sur un chapitre, noter jugement et tokens, générer les autres, juger chacun et remplir la grille d'OKR-6. | Étudiant | S1, S2, P1 |
| A2 | Produire un deuxième cours sans aucun changement de l'interface pendant sa génération, et lire la ligne OKR-1. | Étudiant | S3 |
| A3 | Après 4.3, transformer chaque « non » en bug et reprendre dans le travail reporté les constats que le jugement rend gênants. | Sofia (PO) | D3, D4 |
| A4 | Configurer `git config user.email` avec l'adresse `noreply` de GitHub, le dépôt étant public. | Étudiant | `review-E04.md` |

## Décisions à enregistrer

Aucune. L'auto-évaluation sans échéances et le format de stockage local se changent sans toucher aux cartes générées ; le choix des modèles est dans l'architecture.

## Verdict : rejeté

Cause : la story 4.3 est inachevée (`pending_tickets` : 4.3).

| Critère « Done when » | Jugement | Preuve |
| --- | --- | --- |
| Un deuxième cours affiche ses cartes sans modifier l'interface | non mesuré | aucune carte réelle ; données synthétiques seulement |
| Chaque carte affiche sa source | atteint sur données synthétiques | `e2e/cards.spec.ts` |
| Tokens des QCM et des cartes du cours test au plus à 39 500, nombres relevés | non mesuré | QCM d'un chapitre sur 4, aucune carte |
| Quatre oui d'OKR-6 sur chaque écran livré, en clair et en sombre | non mesuré | grille non remplie pour l'écran des cartes |

## Questions ouvertes

- L'étudiant juge-t-il les cartes utiles et exactes avec `sonnet` en rédaction ? Seule la story 4.3 répond.

## Hypothèses

- « E04 » désigne le dossier `epic-cartes-memoire`.
- La rétrospective porte sur une épique inachevée : 4.3 (`backlog`) est le seul ticket ouvert ; aucun ticket n'est à `built`.
- Verdict rejeté imposé par ce ticket, sans décision humaine.
- Les constats mineurs d'E03 et d'E04 encore ouverts sont ajoutés au travail reporté, à la demande de l'orchestrateur.
- Aucun contenu de cours n'est repris ici, le dépôt étant public.
- Les suites et les actions A1 à A4 sont des propositions.
