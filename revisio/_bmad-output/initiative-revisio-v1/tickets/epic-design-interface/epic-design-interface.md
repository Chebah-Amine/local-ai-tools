---
type: epic
title: "Design de l'interface"
parent: "initiative-revisio-v1"
covers: ["E05", "CAP-8"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: true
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

## Requirements

- **E05-REQ-01 — Jetons:** L'interface shall tirer chaque couleur, police et durée de `src/format/design.ts`, concordant avec `DESIGN.md`.
- **E05-REQ-02 — Thème:** L'interface shall suivre le thème clair ou sombre du système.
- **E05-REQ-03 — Police:** L'interface shall afficher son texte en Atkinson Hyperlegible Next, servie par le serveur local.
- **E05-REQ-04 — Cours:** WHEN l'étudiant ouvre `#/`, l'interface shall afficher l'écran « Cours » de `DESIGN.md`.
- **E05-REQ-05 — Chapitres:** WHEN l'étudiant ouvre un cours, l'interface shall afficher ses chapitres en tuiles selon `DESIGN.md`.
- **E05-REQ-06 — États:** IF un état listé dans `DESIGN.md#States` survient, THEN l'interface shall afficher la présentation de cet état.
- **E05-REQ-07 — Couleur:** L'interface shall choisir la couleur de chaque chapitre par son rang dans le cours.
- **E05-REQ-08 (OKR-5) — Sections:** WHEN une fiche s'ouvre, l'interface shall afficher une seule section, désignée par l'adresse.
- **E05-REQ-09 — Navigation:** L'interface shall permettre de changer de section et de chapitre selon `DESIGN.md#Navigation`.
- **E05-REQ-10 — Éléments:** L'interface shall afficher chaque élément de fiche avec la forme et le libellé de `DESIGN.md#Components`.
- **E05-REQ-11 (OKR-5) — Téléphone:** WHILE la fenêtre mesure au plus 899 px, l'interface shall appliquer la disposition étroite de `DESIGN.md`.
- **E05-REQ-12 — Mouvement:** WHEN l'adresse change, l'interface shall jouer la transition décrite dans `DESIGN.md#Navigation`.
- **E05-REQ-13 — Mouvement réduit:** IF le système demande un mouvement réduit, THEN l'interface shall n'exécuter ni animation ni transition.
- **E05-REQ-14 — Accessibilité:** L'interface shall respecter le contraste, le clavier et les noms de `DESIGN.md#Accessibility`.
- **E05-REQ-15 — Données intactes:** L'interface shall afficher les fiches existantes sans changement de format, de consigne ni de génération.
- **E05-REQ-16 (OKR-6) — Grille:** WHEN les écrans sont livrés, la validation d'E05 shall relever quatre réponses oui ou non par écran et par thème.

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
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-13, AD-16)

## Notes

- Saved: Commence par un `DESIGN.md` et des maquettes HTML sur les vraies fiches, en deux directions visuelles. L'étudiant en choisit une avant tout code (OQ-8).
- Saved: Applique ensuite le design choisi aux écrans existants, sans régénérer les fiches.
- Saved: Référence : « Révisions Archi Tech » (une page, onglets de chapitre en couleur, thèmes clair et sombre, cartes à retourner, quiz avec correction immédiate, cartes mentales, schémas, jauges de progression). Viser l'équivalent, pas la copie.
- Saved: Attente de l'étudiant : « quelque chose de simple, mais quelque chose qui soit beau, agréable à relire ».
- Saved: Les maquettes contiennent du contenu de cours : elles restent hors du dépôt git, qui est public. `DESIGN.md` n'en contient pas et y entre.
- Saved: Aucun nouvel outil ni plugin payant.
- Decision: 2026-12-27, OQ-8 : direction B « Pas à pas », choisie par l'étudiant et décrite dans `DESIGN.md`.
- Decision: 2026-12-27, pas de PRD d'épique : le PRD, `DESIGN.md` et AD-16 fixent le comportement.
- Decision: 2026-12-27, trois stories en une seule file (écrans de liste, fiche, téléphone et mouvement) : elles partagent `src/ui`.
- Decision: 2026-12-27, la grille d'OKR-6 est l'étape humaine de la dernière story.
