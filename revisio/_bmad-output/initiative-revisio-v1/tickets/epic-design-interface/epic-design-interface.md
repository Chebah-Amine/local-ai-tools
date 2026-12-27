---
type: epic
title: "Design de l'interface"
parent: "initiative-revisio-v1"
covers: ["E05", "CAP-8"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: false
risk: medium
---

# Design de l'interface

## Description

L'étudiant révise ses fiches dans une interface simple, belle et dynamique, dont le design sert ensuite aux schémas, aux QCM et aux cartes. S'appuie sur les écrans et les fiches d'E01.

## Outcome

L'étudiant révise ses fiches dans une interface simple, belle et dynamique, dont le design sert ensuite aux schémas, aux QCM et aux cartes.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |
| OKR-6 | Interface agréable : Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

## Invariants

INV-1 à INV-13 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Done when

- L'étudiant répond quatre fois oui à la grille d'OKR-6 sur chaque écran d'E01, en thème clair et en thème sombre (INV-13).
- L'étudiant a choisi une des deux directions visuelles avant tout code (OQ-8).
- Les écrans existants suivent le design choisi, sans régénération des fiches.

## Boundaries

- Non-goal : Fiche, format des supports et génération (E01).
- Non-goal : Schémas (E02).
- Non-goal : QCM (E03).
- Non-goal : Cartes mémoire (E04).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E05
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-13, AD-16)

## Notes

- Saved: Commence par un `DESIGN.md` et des maquettes HTML sur les vraies fiches, en deux directions visuelles. L'étudiant en choisit une avant tout code (OQ-8).
- Saved: Applique ensuite le design choisi aux écrans existants, sans régénérer les fiches.
- Saved: Référence : « Révisions Archi Tech » (une page, onglets de chapitre en couleur, thèmes clair et sombre, cartes à retourner, quiz avec correction immédiate, cartes mentales, schémas, jauges de progression). Viser l'équivalent, pas la copie.
- Saved: Attente de l'étudiant : « quelque chose de simple, mais quelque chose qui soit beau, agréable à relire ».
- Saved: Les maquettes contiennent du contenu de cours : elles restent hors du dépôt git, qui est public. `DESIGN.md` n'en contient pas et y entre.
- Saved: Aucun nouvel outil ni plugin payant.
- Open question: OQ-8, direction visuelle ; l'étudiant, au début d'E05, avant tout code.
