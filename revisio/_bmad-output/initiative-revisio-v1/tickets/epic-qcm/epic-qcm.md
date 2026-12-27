---
type: epic
title: "QCM"
parent: "initiative-revisio-v1"
covers: ["E03", "CAP-2", "CAP-5", "CAP-8"]
okrs: ["OKR-1", "OKR-2", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: false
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

## Invariants

INV-1 à INV-13 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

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
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-7, AD-10, AD-16)

## Notes

- Saved: mettre `npm run tokens` au score d'AD-10 (QCM et cartes seuls) avant la première génération de QCM.
