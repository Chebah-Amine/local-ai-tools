---
epic: epic-qcm
date: 2026-12-29
verdict: rejected
criteria: declared
headless: true
---

# Rétrospective E03 : QCM

## Résumé de l'épique

[E03](epic-qcm.md), stories 3.1 à 3.3 livrées par la PR #12 (`86d46ea`), puis passage de la rédaction des QCM à `sonnet` par la PR #13 (`4692516`), CI `check` et `e2e` au vert sur les deux. La story 3.4 reste ouverte : le verdict machine est donc **rejeté**. Le code livré ne porte aucun constat bloquant.

| Ticket | État | Plage mesurée |
| --- | --- | --- |
| 3.1 Score et code commun ([plan](tickets/story-le-score-de-tokens-suit-l-objectif-et-les-supports-partagent-leur-code-plan.md)) | done | `006bf8d..a748ddc` |
| 3.2 Génération vérifiée ([plan](tickets/story-la-commande-generate-ecrit-les-qcm-verifies-d-un-chapitre-plan.md)) | done | `a748ddc..8edbded` |
| 3.3 Écran des QCM ([plan](tickets/story-l-etudiant-s-entraine-sur-les-qcm-d-un-chapitre-plan.md)) | done | `8edbded..b7e8cf3` |
| Revue d'épique | | `b7e8cf3..0f267a7` |
| Modèle et consigne (PR #13) | | `4692516` |
| 3.4 Génération réelle et jugement ([story](tickets/story-l-etudiant-genere-les-qcm-du-cours-test-et-les-juge.md)) | **backlog** | aucune |

La fusion en squash a sorti les `baseline_revision` de l'historique de `HEAD`. Les plages viennent des commits d'origine, présents dans le dépôt local.

`tickets.py trace` : 34 exigences couvertes sur 34, OKR-1, 2, 5 et 6 rattachés, trois plans liés (3.4 n'en a pas). Aucun invariant déclaré dans le champ lu par `trace` (`declared_invariants` vide).

**Preuves lues** : épique, entrées, plans, story 3.4, `.memlog.md`, commits et volumes par fichier, PR #12 et #13, `.autopilot/review-E03.md`, `pr-E03.md` et `answers.md` (hors git), [travail reporté](../../deferred-work.md), [rétrospective E02](../epic-schemas-travailles/epic-schemas-travailles-retrospective.md), états, comptes et QCM réel dans `content/` (hors git). **Non lu** : transcriptions et journaux des sessions, stories 3.1 à 3.3. Aucun dossier de run dans l'épique.

**Périmètre réduit** : les lentilles de `bmad-review` n'ont pas été relancées sur tout le diff. Relecture dans la session, sans sous-agents, des contrôles, de l'étape `quiz`, des empreintes, du score et des consignes. L'écran, les styles, `quiz-check.ts`, le code commun et les tests n'ont pas été relus ligne à ligne ; la revue d'épique les couvre.

## Constats

### Vues d'ensemble

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| C1 | La tenue des états, la file et la boucle de vérification sont communes aux supports. `diagrams.ts` fait 231 lignes. Les cartes peuvent s'y brancher sans copie. | `f9df981`, `steps/support.ts`, `steps/verify.ts`, `steps/sheet.ts` | accepter |
| C2 | `styles/sheet.css` fait 766 lignes. | fichier | reporter |
| C3 | Consignes, format et empreintes des fiches et des schémas inchangés, les empreintes étant figées par un test. L'empreinte des QCM ne l'est pas. | `f96ec8a`, `tests/generation/fingerprints.test.ts`, `review-E03.md` | reporter |

### Écarts à la spécification

| # | Constat | Source | Suite |
| --- | --- | --- | --- |
| S1 | L'architecture fixe `opus` pour la rédaction et la relecture ; l'étape `quiz` utilise `sonnet`. | arch-spine, ligne « Modèle et effort, par étape » ; `revisio.config.json` ; `4692516` | réconcilier |
| S2 | Un QCM réel existe pour un chapitre sur 4 : 17 questions, aucun retrait, aucune réparation. La réponse de l'étudiant à ce premier essai n'est pas consignée. | `content/*/quiz.status.json`, story 3.4 | corriger (étudiant) |
| S3 | Coût de ce chapitre : 4 420 tokens de sortie (rédaction 4 063, relecture 357), sous le repère de 4 900 de la story 3.4. À ce rythme, 4 chapitres laissent environ 21 800 tokens aux cartes sous le seuil Passable et 10 300 sous Excellent. Projection sur un seul chapitre. | `npm run tokens`, E03-REQ-02 | accepter, entrée d'E04 |
| S4 | Les constats mineurs de l'épique ne sont que dans un fichier hors git, pas dans le travail reporté. | `review-E03.md`, [travail reporté](../../deferred-work.md) | corriger |

### Défauts et trous de vérification

| # | Lentille | Constat | Source | Suite |
| --- | --- | --- | --- | --- |
| D1 | adversariale | Sur le QCM réel, la bonne réponse est strictement la plus longue dans 8 questions sur 17 (hasard : environ 4), pour un écart moyen de longueur faible (rapport 1,03). La consigne demande des longueurs proches ; rien ne le mesure. | `content/*/quiz.json`, `prompts/quiz.md` | à juger dans 3.4, mesurer sur les autres chapitres |
| D2 | cas limites | Le modèle n'entre pas dans l'empreinte : après un changement de modèle, un QCM `ready` reste en place sans `--force`. `maxQuestions` n'y entre pas non plus. | `checks/fingerprint.ts` (`quizFingerprint`) | accepter, à savoir pour E04 |
| D3 | cas limites | Un chapitre dont la fiche n'a que des Compléments reste « sans ce support » : le score n'a jamais de verdict. | `checks/score.ts`, `review-E03.md` | reporter, à régler avec les cartes |
| D4 | cas limites | Le renvoi à un choix par sa lettre ou son rang n'est contrôlé par le code que dans l'explication, avec des faux négatifs et des faux positifs. | `checks/quiz.ts`, `review-E03.md` | reporter |
| D5 | cas limites | Aucun contrôle des questions en double. Sur le QCM réel, les 17 énoncés sont distincts. | `steps/quiz.ts`, `review-E03.md` | reporter |
| D6 | adversariale | Des textes produits par Claude vont au terminal sans filtrage des caractères de contrôle ni borne. | `steps/quiz-check.ts`, `steps/support.ts`, `review-E03.md` | reporter |
| D7 | trou de vérification | La comparaison de modèles qui fonde la PR #13 (« qualité comparable ou meilleure ») n'est consignée ni dans l'arbre ni dans la PR. | `4692516`, PR #13 | corriger pour les cartes (A5) |

Les autres constats de `review-E03.md` (plage « 12 à 18 » en dur, nombre de retraits absent du terminal, choix différant par la seule casse) restent ouverts et n'ont pas été revérifiés.

### Processus

| # | Leçon | Source |
| --- | --- | --- |
| P1 | La génération des QCM est passée d'`opus` à `sonnet` après la fusion de l'épique (PR #13) : beaucoup moins de tokens de sortie, les règles de qualité (niveau, mauvaises réponses, auto-relecture) écrites dans `prompts/quiz.md`, la relecture restant sur `opus`. Pour E04, choisir le modèle de rédaction des cartes par un essai mesuré avant la génération complète, avec les règles de qualité dans la consigne et une relecture `opus`. | `4692516`, `revisio.config.json` |
| P2 | La revue d'épique a trouvé ce que les revues de story n'avaient pas vu, dont un QCM écrit d'une fiche antérieure compté dans le score. La fraîcheur d'un support dérivé touche le score autant que l'écran. | `0f267a7`, plans 3.1 et 3.2 |
| P3 | Trois stories de code plus grosses, sans passe de revue supplémentaire par story, avec revue d'épique et audit de sécurité : livrées, aucun constat bloquant à l'audit. | `answers.md`, PR #12 |

## Vérification du comportement

Sur `4692516`, Edge, Windows :

- `npm run typecheck`, `npm run lint` et `npm run build` sans erreur (Vite signale un bloc de plus de 500 ko) ; `npm test` : 800 réussis, 1 ignoré ; `npm run test:e2e` : 78 réussis.
- QCM réel : empreinte de fiche à jour, aucun défaut selon les contrôles du code.
- Application sur ce QCM, à 1280 px en clair et 390 px en sombre : les 17 questions répondues au clavier, verdict écrit, réponses marquées par un libellé, explication et sources affichées, « Recommencer » à la fin, aucun débordement horizontal. Une erreur console 404 (`favicon.ico`).

Non vérifié : lecteur d'écran, exactitude des questions par rapport au cours, génération relancée (elle dépense l'abonnement), deuxième cours.

## Suivi de la rétrospective précédente

| Action E02 | Responsable | Résultat |
| --- | --- | --- |
| A1 « Terminer 2.5 : juger les schémas de chaque chapitre, remplir la grille d'OKR-6 en clair et en sombre, noter les tokens. » | Étudiant | non fait : 2.5 est `backlog` |
| A2 « Avant la génération des QCM, mettre en commun la comptabilité des statuts, la file de travail et la boucle de vérification, et découper `steps/diagrams.ts`. » | Amelia (dev) | fait : `f9df981` |
| A3 « Reporter les constats ouverts d'E02 dans `deferred-work.md`. » | Sofia (PO) | non fait : le fichier n'a qu'une entrée d'E05 |
| A4 « Ajouter un test qui passe l'exemple SVG de `prompts/diagrams.md` dans `svgDefects`. » | Amelia (dev) | fait : `cf20ce9`, `tests/generation/prompt-example.test.ts` |
| A5 « Dans les stories qui traitent une sortie du modèle, écrire les bornes (taille, durée, isolement) dans le contrat. » | Sofia (PO) | fait pour la taille et le volume (E03-REQ-12, E03-REQ-14) ; durée et isolement non relus dans la story 3.2 |
| A6 « Pour toute story `hitl`, consigner la réponse de l'étudiant dans le ticket dès qu'elle est donnée, y compris une réponse partielle. » | Orchestrateur | reprise dans les notes de 3.4 ; aucune réponse consignée à ce jour (S2) |

## Actions

Propositions, aucune appliquée.

| # | Action | Responsable | Constat |
| --- | --- | --- | --- |
| A1 | Terminer 3.4 : juger le chapitre généré, générer les 3 autres avec `--support quiz` sans `--force`, juger chacun, remplir la grille d'OKR-6, noter tokens et nombre de questions. | Étudiant | S2, S3, D1 |
| A2 | Écrire dans l'architecture le modèle par étape : `sonnet` pour `quiz`, `opus` pour sa relecture. | Winston (architecte) | S1 |
| A3 | Reporter les constats ouverts d'E02 et d'E03 dans `deferred-work.md`. | Sofia (PO) | S4, D3 à D6 |
| A4 | Dans les stories d'E04 : essai des cartes sur un chapitre (modèle, tokens, jugement) avant la génération complète ; règles de qualité dans la consigne ; relecture `opus` ; budget de tokens tiré du reste laissé par les QCM. | Sofia (PO) | P1, S3 |
| A5 | Quand un modèle ou un effort change, consigner la comparaison (modèles, tokens, critère de jugement) dans le ticket ou la PR, sans contenu de cours. | Orchestrateur | D7 |
| A6 | Dans les contrats d'E04, traiter la fraîcheur et le chapitre fait de seuls Compléments pour le score comme pour l'écran. | Sofia (PO) | P2, D3 |

## Décisions à enregistrer

Aucune. Le choix du modèle se défait par une ligne de configuration ; la réconciliation de l'architecture (A2) suffit.

## Verdict : rejeté

Cause : la story 3.4 est inachevée (`pending_tickets` : 3.4).

| Critère « Done when » | Jugement | Preuve |
| --- | --- | --- |
| Un deuxième cours affiche ses QCM sans modifier l'interface | non mesuré | un seul cours réel ; parcours sur données synthétiques seulement |
| Chaque question affiche sa source | atteint | e2e et QCM réel (vérification ci-dessus) |
| `npm run tokens` relève les tokens des QCM selon AD-10, sans verdict | atteint | relevé réel : « sans verdict (supports manquants) » |
| Quatre oui d'OKR-6 sur chaque écran livré | non mesuré | grille non remplie |

## Questions ouvertes

- L'étudiant juge-t-il les questions de `sonnet` utiles et exactes ? Un « non » remet en cause le choix du modèle avant E04.

## Hypothèses

- « E03 » désigne le dossier `epic-qcm`.
- La rétrospective porte sur une épique inachevée : 3.4 (`backlog`) est le seul ticket ouvert ; aucun ticket n'est à `built`.
- Verdict rejeté imposé par ce ticket, sans décision humaine.
- La PR #13 fait partie d'E03, comme son titre l'indique.
- Le QCM réel vient du premier essai de la story 3.4 ; qui l'a lancé n'est consigné nulle part.
- Aucun contenu de cours n'est repris ici, le dépôt étant public.
- Les suites et les actions A1 à A6 sont des propositions.
