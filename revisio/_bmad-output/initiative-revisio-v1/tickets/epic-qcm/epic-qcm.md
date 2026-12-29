---
type: epic
title: "QCM"
parent: "initiative-revisio-v1"
covers: ["E03", "CAP-2", "CAP-5", "CAP-8"]
okrs: ["OKR-1", "OKR-2", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: true
risk: medium
---

# QCM

## Description

L'étudiant s'entraîne sur des QCM sourcés par chapitre, dans une interface QCM écrite une fois. S'appuie sur le socle et la fiche vérifiée d'E01, et sur le design d'E05.

## Outcome

L'étudiant s'entraîne sur des QCM sourcés par chapitre, dans une interface QCM écrite une fois.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens de sortie pour générer les QCM et les cartes d'un cours, à partir de ses fiches | ~56 500 (part comparable de l'application générée en une fois) | −30 % (≤ 39 500) | −40 % (≤ 34 000) | −50 % (≤ 28 000) | Réflexion, relectures, réparations et échecs compris. Seuils du cours test (4 chapitres) ; pour un autre cours, au prorata : 9 900, 8 500 et 7 000 par chapitre. Lu à chaque cours, une fois ses QCM et ses cartes générés. | E03, E04 (mesure : E01) |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |
| OKR-6 | Interface agréable : Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

## Requirements

- **E03-REQ-01 (OKR-2) — Score:** `npm run tokens` shall compter dans le score les seuls tokens de sortie des QCM et des cartes des chapitres actuels.
- **E03-REQ-02 (OKR-2) — Seuils:** `npm run tokens` shall comparer le score, pour n chapitres, à 39 500, 34 000 et 28 000, multipliés par n / 4.
- **E03-REQ-03 — Relevés à part:** `npm run tokens` shall afficher la détection, les fiches, les schémas et les tokens d'entrée hors du score.
- **E03-REQ-04 — Sans verdict:** IF des QCM ou des cartes manquent, ou un de leurs appels est sans compte, THEN `npm run tokens` shall n'annoncer aucun verdict.
- **E03-REQ-05 — Code commun:** La génération shall partager entre les supports la tenue des états, la file de travail et la boucle contrôle, relecture, réparation.
- **E03-REQ-06 — Fiches et schémas intacts:** Revisio shall laisser inchangés les consignes, les formats et les empreintes des fiches et des schémas.
- **E03-REQ-07 — Exemple de la consigne:** L'exemple SVG de la consigne des schémas shall passer les contrôles du code, vérifié par un test.
- **E03-REQ-08 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les QCM de chaque chapitre dont la fiche est `ready`.
- **E03-REQ-09 — QCM seuls:** WHEN `--support quiz` est donné, Revisio shall générer les seuls QCM, sans appel pour les fiches ni les schémas.
- **E03-REQ-10 (OKR-2) — Entrée:** L'étape `quiz` et sa relecture shall envoyer à Claude la seule fiche vérifiée, sans image ni texte de diapo.
- **E03-REQ-11 — Question:** Chaque question shall porter un énoncé, 4 choix distincts, une seule bonne réponse, une explication et des identifiants d'éléments.
- **E03-REQ-12 (OKR-2) — Volume:** Revisio shall retenir au plus `maxQuestions` questions par chapitre, 18 par défaut.
- **E03-REQ-13 — Citations:** IF une question cite un identifiant absent ou un complément, THEN Revisio shall la traiter comme en défaut.
- **E03-REQ-14 — Bornes:** IF un énoncé ou une explication dépasse 300 caractères, ou un choix 150, THEN Revisio shall traiter la question comme en défaut.
- **E03-REQ-15 — Ordre des choix:** Revisio shall ordonner les choix par le code, sans que l'explication désigne un choix par sa lettre ou son rang.
- **E03-REQ-16 — Relecture:** Un appel neuf shall vérifier questions et réponses contre la fiche et ne rendre que les défauts.
- **E03-REQ-17 — Réparation:** WHEN une question est en défaut, Revisio shall faire réécrire les seules questions en défaut, `maxRepairs` fois au plus.
- **E03-REQ-18 — Retrait:** IF une question reste en défaut, THEN Revisio shall la retirer et noter le nombre de retraits.
- **E03-REQ-19 — Aucune question:** IF aucune question ne reste, THEN Revisio shall marquer le support `failed` et garder les QCM précédents.
- **E03-REQ-20 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E03-REQ-21 — Échec signalé:** IF des QCM échouent, THEN Revisio shall les compter dans la notification de l'exécution.
- **E03-REQ-22 (OKR-2) — Comptes:** `npm run tokens` shall afficher les tokens des appels `quiz` et le nombre de questions face à la référence de 74.
- **E03-REQ-23 (OKR-5) — Écran:** L'interface shall afficher une question à la fois à l'adresse `#/<cours>/<chapitre>/qcm`, dans la couleur du chapitre.
- **E03-REQ-24 — Réponse immédiate:** WHEN l'étudiant choisit une réponse, l'interface shall montrer juste ou faux, la bonne réponse et l'explication, sans reprise possible.
- **E03-REQ-25 — Sources:** WHEN l'étudiant a répondu, l'interface shall afficher les sources des éléments cités par la question.
- **E03-REQ-26 — Correction:** WHERE une question cite une correction, l'interface shall afficher après la réponse la mention « Correction ».
- **E03-REQ-27 — Fin:** WHEN la dernière question est répondue, l'interface shall afficher le nombre de bonnes réponses et proposer de recommencer.
- **E03-REQ-28 — Réponses gardées:** L'interface shall garder les réponses dans `localStorage` et les ignorer quand les QCM ont changé.
- **E03-REQ-29 — Périmé:** IF la fiche affichée diffère de celle des QCM, THEN l'interface shall n'en afficher aucun.
- **E03-REQ-30 — Accès:** L'interface shall afficher l'état des QCM sur chaque chapitre et mener aux QCM lisibles depuis la fiche.
- **E03-REQ-31 — Clavier et lecteurs:** L'interface shall permettre de répondre et d'avancer au clavier, avec un verdict annoncé et jamais porté par la couleur seule.
- **E03-REQ-32 (OKR-6) — Écrans:** L'écran des QCM shall suivre `DESIGN.md`, qui le décrit, en clair, en sombre et à 390 px, sans débordement.
- **E03-REQ-33 (OKR-5, OKR-6) — Jugement:** WHEN les QCM du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.
- **E03-REQ-34 (OKR-2) — Relevé:** WHEN les QCM du cours test existent, l'étudiant shall noter leurs tokens et leur nombre de questions.

## Invariants

INV-1 à INV-13 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Le score de tokens suit l'objectif, et les supports partagent leur code | E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07 | INV-5, INV-7, INV-9, INV-10 | OKR-2 |
| **2** | La commande generate écrit les QCM vérifiés d'un chapitre | E03-REQ-08, E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12, E03-REQ-13, E03-REQ-14, E03-REQ-15, E03-REQ-16, E03-REQ-17, E03-REQ-18, E03-REQ-19, E03-REQ-20, E03-REQ-21, E03-REQ-22 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11 | OKR-1, OKR-2 |
| **3** | L'étudiant s'entraîne sur les QCM d'un chapitre | E03-REQ-23, E03-REQ-24, E03-REQ-25, E03-REQ-26, E03-REQ-27, E03-REQ-28, E03-REQ-29, E03-REQ-30, E03-REQ-31, E03-REQ-32 | INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13 | OKR-1, OKR-5, OKR-6 |
| **4** | L'étudiant génère les QCM du cours test et les juge | E03-REQ-33, E03-REQ-34 | INV-1, INV-2, INV-8, INV-13 | OKR-2, OKR-5, OKR-6 |

## Done when

- Un deuxième cours affiche ses QCM sans modifier l'interface (OKR-1, INV-5).
- Chaque question affiche sa source (INV-2).
- `npm run tokens` relève les tokens des QCM d'un cours selon AD-10, sans verdict : le seuil d'OKR-2 se juge avec les cartes (E04).
- Chaque écran livré obtient quatre oui à la grille d'OKR-6, en thème clair et en thème sombre (INV-13).

## Boundaries

- Non-goal : Fiche, format commun et interface de navigation (E01).
- Non-goal : Choix du design (E05).
- Non-goal : Schémas (E02).
- Non-goal : Cartes mémoire (E04).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E03
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-7, AD-10, AD-16)

## Notes

- Saved: mettre `npm run tokens` au score d'AD-10 (QCM et cartes seuls) avant la première génération de QCM.
- Decision: 2026-12-29, pas de PRD d'épique : le PRD, AD-6, AD-7, AD-10 et `DESIGN.md` fixent le comportement ; les points restants sont dans les hypothèses.
- Decision: 2026-12-29, pas de passe UX ni d'architecture d'épique : usage personnel, jetons d'E05 ; la story 3 décrit l'écran des QCM dans `DESIGN.md`.
- Decision: 2026-12-29, découpage en trois stories de code et une étape humaine, moins de stories et plus grosses : (1) score d'AD-10 et code commun, (2) génération vérifiée, (3) interface, (4) vraie génération.
- Decision: 2026-12-29, le score et la mise en commun (rétrospective E02, A2) passent d'abord : le score précède toute génération réelle (OQ-3) et les QCM n'ajoutent pas de troisième copie.
- Decision: 2026-12-29, les actions A4, A5 et A6 de la rétrospective E02 vivent dans les stories 1, 2 et 4 ; A1 reste à la story 2.5 d'E02, qui ne bloque pas E03.
- Decision: 2026-12-29, les stories s'enchaînent, sans parallèle ; la story 1 attend la story 2.3, car elle réorganise le code des schémas.
- Assumption: QCM à 4 choix et une seule bonne réponse, explication d'une phrase, 18 questions au plus par chapitre (référence : 74 pour 4 chapitres) ; voir Q2 de `.autopilot/questions.md`.
- Assumption: Une question ne cite jamais un complément (INV-1, INV-3), comme un schéma.
- Assumption: Une question encore en défaut est retirée et les autres publiées, comme un élément de fiche (AD-7).
- Assumption: L'interface n'affiche pas le nombre de questions retirées ; `quiz.status.json` le garde.
- Assumption: On entre dans les QCM depuis la fiche ; la tuile de chapitre affiche leur état.
