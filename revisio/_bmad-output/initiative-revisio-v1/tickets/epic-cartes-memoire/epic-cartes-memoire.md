---
type: epic
title: "Cartes mémoire"
parent: "initiative-revisio-v1"
covers: ["E04", "CAP-2", "CAP-6", "CAP-8"]
okrs: ["OKR-1", "OKR-2", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: true
risk: medium
---

# Cartes mémoire

## Description

L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois. S'appuie sur le socle et la fiche vérifiée d'E01, et sur le design d'E05.

## Outcome

L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens de sortie pour générer les QCM et les cartes d'un cours, à partir de ses fiches | ~56 500 (part comparable de l'application générée en une fois) | −30 % (≤ 39 500) | −40 % (≤ 34 000) | −50 % (≤ 28 000) | Réflexion, relectures, réparations et échecs compris. Seuils du cours test (4 chapitres) ; pour un autre cours, au prorata : 9 900, 8 500 et 7 000 par chapitre. Lu à chaque cours, une fois ses QCM et ses cartes générés. | E03, E04 (mesure : E01) |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |
| OKR-6 | Interface agréable : Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

## Requirements

- **E04-REQ-01 — Carte:** Chaque carte shall porter un recto, un verso et des identifiants d'éléments.
- **E04-REQ-02 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les cartes de chaque chapitre dont la fiche est `ready`.
- **E04-REQ-03 — Cartes seules:** WHEN `--support cards` est donné, Revisio shall générer les seules cartes, sans appel pour un autre support.
- **E04-REQ-04 (OKR-2) — Entrée:** L'étape `cards` et sa relecture shall envoyer à Claude la seule fiche vérifiée, depuis un dossier de travail vide.
- **E04-REQ-05 (OKR-2) — Volume:** Revisio shall retenir au plus `maxCards` cartes par chapitre, 36 par défaut.
- **E04-REQ-06 — Citations:** IF une carte cite un identifiant absent ou un complément, THEN Revisio shall la traiter comme en défaut.
- **E04-REQ-07 — Bornes:** IF un recto dépasse 200 caractères ou un verso 300, THEN Revisio shall traiter la carte comme en défaut.
- **E04-REQ-08 — Doublons:** IF deux cartes ont le même recto, casse et espaces ignorés, THEN Revisio shall traiter la seconde comme en défaut.
- **E04-REQ-09 — Relecture:** Un appel neuf shall vérifier les cartes contre la fiche et ne rendre que les défauts.
- **E04-REQ-10 — Réparation:** WHEN une carte est en défaut, Revisio shall faire réécrire les seules cartes en défaut, `maxRepairs` fois au plus.
- **E04-REQ-11 — Retrait:** IF une carte reste en défaut, THEN Revisio shall la retirer et noter le nombre de retraits.
- **E04-REQ-12 — Aucune carte:** IF aucune carte ne reste, THEN Revisio shall marquer le support `failed` et garder les cartes précédentes.
- **E04-REQ-13 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E04-REQ-14 — Échec signalé:** IF des cartes échouent, THEN Revisio shall les compter dans la notification de l'exécution.
- **E04-REQ-15 — Qualité:** La consigne des cartes shall porter les règles de qualité listées dans les notes de la story 1.
- **E04-REQ-16 (OKR-2) — Modèles:** La configuration shall rédiger les cartes avec `sonnet` et les relire avec `opus`, en effort `medium`.
- **E04-REQ-17 — Code commun:** La génération shall partager entre QCM et cartes le cycle d'un support, sans copie.
- **E04-REQ-18 (OKR-2) — Supports intacts:** Revisio shall laisser inchangés les consignes, formats et empreintes des fiches, schémas et QCM.
- **E04-REQ-19 (OKR-2) — Comptes:** `npm run tokens` shall afficher les tokens des cartes et leur nombre face à la référence de 142.
- **E04-REQ-20 — Fraîcheur:** IF des cartes viennent d'une autre version de la fiche, THEN `npm run tokens` shall les compter comme manquantes.
- **E04-REQ-21 — Compléments seuls:** IF une fiche prête n'a que des Compléments, THEN `npm run tokens` shall exclure ce chapitre des manquants et des seuils.
- **E04-REQ-22 — Architecture:** L'architecture shall nommer le modèle de rédaction et de relecture des QCM et des cartes.
- **E04-REQ-23 — Travail reporté:** `deferred-work.md` shall lister les constats encore ouverts des revues E02 et E03.
- **E04-REQ-24 (OKR-5) — Écran:** L'interface shall afficher une carte à la fois à l'adresse `#/<cours>/<chapitre>/cartes`, dans la couleur du chapitre.
- **E04-REQ-25 — Recto:** WHILE une carte n'est pas retournée, l'interface shall ne montrer que son recto.
- **E04-REQ-26 — Verso:** WHEN l'étudiant retourne une carte, l'interface shall afficher son verso et les sources des éléments cités.
- **E04-REQ-27 — Correction:** WHERE une carte cite une correction, l'interface shall afficher au verso la mention « Correction ».
- **E04-REQ-28 (OKR-5) — Auto-évaluation:** WHEN le verso est affiché, l'interface shall proposer « Je savais » et « À revoir ».
- **E04-REQ-29 — Fin:** WHEN la dernière carte est jugée, l'interface shall afficher le nombre de cartes sues et à revoir.
- **E04-REQ-30 (OKR-5) — Reprise des cartes:** WHEN une série est finie, l'interface shall proposer de revoir les seules cartes à revoir, ou toutes.
- **E04-REQ-31 — Jugements gardés:** L'interface shall garder les jugements dans `localStorage` et les ignorer quand les cartes ont changé.
- **E04-REQ-32 — Périmé:** IF la fiche affichée diffère de celle des cartes, THEN l'interface shall n'en afficher aucune.
- **E04-REQ-33 — Accès:** L'interface shall afficher l'état des cartes sur chaque chapitre et mener aux cartes lisibles depuis la fiche.
- **E04-REQ-34 — Rien à réviser:** IF une fiche n'a que des Compléments, THEN l'interface shall n'afficher aucun état de QCM ni de cartes.
- **E04-REQ-35 — Clavier et lecteurs:** L'interface shall permettre de retourner et juger au clavier, avec un verso annoncé.
- **E04-REQ-36 (OKR-6) — Écrans:** L'écran des cartes shall suivre `DESIGN.md`, qui le décrit, en clair, en sombre et à 390 px, sans débordement.
- **E04-REQ-37 (OKR-2) — Essai:** WHEN les cartes d'un premier chapitre existent, l'étudiant shall noter leur jugement et leurs tokens avant les autres.
- **E04-REQ-38 (OKR-5, OKR-6) — Jugement:** WHEN les cartes du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.
- **E04-REQ-39 (OKR-2) — Relevé:** WHEN les QCM et les cartes du cours test existent, l'étudiant shall noter le score et le nombre de cartes.
- **E04-REQ-40 — Comparaison:** IF un modèle ou un effort change, THEN l'étudiant shall consigner modèles, tokens et critère de jugement dans le ticket.

## Invariants

INV-1 à INV-13 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | La commande generate écrit les cartes vérifiées d'un chapitre | E04-REQ-01, E04-REQ-02, E04-REQ-03, E04-REQ-04, E04-REQ-05, E04-REQ-06, E04-REQ-07, E04-REQ-08, E04-REQ-09, E04-REQ-10, E04-REQ-11, E04-REQ-12, E04-REQ-13, E04-REQ-14, E04-REQ-15, E04-REQ-16, E04-REQ-17, E04-REQ-18, E04-REQ-19, E04-REQ-20, E04-REQ-21, E04-REQ-22, E04-REQ-23 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11 | OKR-1, OKR-2 |
| **2** | L'étudiant révise les cartes d'un chapitre | E04-REQ-24, E04-REQ-25, E04-REQ-26, E04-REQ-27, E04-REQ-28, E04-REQ-29, E04-REQ-30, E04-REQ-31, E04-REQ-32, E04-REQ-33, E04-REQ-34, E04-REQ-35, E04-REQ-36 | INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13 | OKR-1, OKR-5, OKR-6 |
| **3** | L'étudiant génère les cartes du cours test et les juge | E04-REQ-37, E04-REQ-38, E04-REQ-39, E04-REQ-40 | INV-1, INV-2, INV-8, INV-13 | OKR-2, OKR-5, OKR-6 |

## Done when

- Un deuxième cours affiche ses cartes sans modifier l'interface (OKR-1, INV-5).
- Chaque carte affiche sa source (INV-2).
- Les tokens de sortie des QCM et des cartes du cours test sont au plus de 39 500, avec le nombre de questions et de cartes relevé (OKR-2).
- Chaque écran livré obtient quatre oui à la grille d'OKR-6, en thème clair et en thème sombre (INV-13).

## Boundaries

- Non-goal : Fiche, format commun et interface de navigation (E01).
- Non-goal : Choix du design (E05).
- Non-goal : Schémas (E02).
- Non-goal : QCM (E03).

## References

- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E04
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-7, AD-10, AD-16)

## Notes

- Decision: 2026-12-29, pas de PRD d'épique : le PRD, AD-4, AD-6, AD-7, AD-10 et `DESIGN.md` fixent le comportement ; les points restants sont dans les hypothèses.
- Decision: 2026-12-29, pas de passe UX ni d'architecture d'épique : usage personnel, jetons d'E05 ; la story 2 décrit l'écran des cartes dans `DESIGN.md`.
- Decision: 2026-12-29, découpage en deux stories de code et une étape humaine : (1) génération, score et documents, (2) interface, (3) vraie génération.
- Decision: 2026-12-29, pas de story à part pour le score ou le code commun : les cartes les éprouvent dans la story 1.
- Decision: 2026-12-29, les stories s'enchaînent, sans parallèle.
- Decision: 2026-12-29, actions de la rétrospective E03 : A2 et A3 dans la story 1 ; A4 dans les stories 1 et 3 ; A5 dans la story 3 ; A6 dans les stories 1 et 2.
- Decision: 2026-12-29, pas de répétition espacée datée : auto-évaluation et reprise des cartes à revoir ; règle reportée par l'architecture à E04.
- Assumption: Recto et verso en texte brut, avec `**gras**` et `` `code` `` ; ni explication ni source dans la carte.
- Assumption: 36 cartes au plus par chapitre (référence : 142 pour 4 chapitres) ; bornes de 200 et 300 caractères.
- Assumption: Les cartes suivent l'ordre où elles sont rédigées, sans mélange.
- Assumption: Une carte ne cite jamais un complément (INV-1, INV-3) ; une carte encore en défaut est retirée et les autres publiées (AD-7).
- Assumption: Un chapitre dont la fiche n'a que des Compléments ne compte ni parmi les manquants ni dans les seuils ; les tokens déjà dépensés restent comptés.
- Assumption: L'interface n'affiche pas le nombre de cartes retirées.
