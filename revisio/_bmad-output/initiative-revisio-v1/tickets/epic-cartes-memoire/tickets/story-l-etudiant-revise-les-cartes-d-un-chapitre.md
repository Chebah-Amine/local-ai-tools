---
id: 2
type: story
title: "L'étudiant révise les cartes d'un chapitre"
parent: "epic-cartes-memoire"
covers: ["E04-REQ-24", "E04-REQ-25", "E04-REQ-26", "E04-REQ-27", "E04-REQ-28", "E04-REQ-29", "E04-REQ-30", "E04-REQ-31", "E04-REQ-32", "E04-REQ-33", "E04-REQ-34", "E04-REQ-35", "E04-REQ-36"]
okrs: ["OKR-1", "OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-12", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1, "3.3", "5.3"]
refined: true
hitl: false
risk: medium
---

# L'étudiant révise les cartes d'un chapitre

## Description

Depuis la fiche, l'étudiant retourne les cartes une à une, dit s'il savait, puis revoit celles à revoir, dans une interface écrite une fois.

## Requirements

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

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-12`, `INV-13`
- Must not change: Format des cartes et génération ; aucune couleur, police ni durée hors de `design.ts`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-24 | Adresse `…/cartes` ; chapitre sans cartes | Carte 1 ; message et retour à la fiche, sans erreur console | Playwright |
| E04-REQ-25, 26, 27, 28 | Carte citant une correction, avant et après retournement | Recto seul ; puis verso, sources, « Correction », deux jugements | Playwright |
| E04-REQ-29, 30, 31 | Dernière carte, « revoir », « toutes », rechargement ; `cards.json` changé | Bilan ; seules les cartes à revoir ; jugements retrouvés ; remise à zéro | Playwright, Vitest |
| E04-REQ-32 | `cards.json` d'une autre fiche | Aucune carte, état « à générer » | Vitest |
| E04-REQ-33 | `ready`, `failed`, `update-failed`, absent | État sur la tuile ; lien depuis la fiche seulement si lisible | Vitest, Playwright |
| E04-REQ-34 | Fiche faite de Compléments seuls | Ni « QCM » ni « Cartes » sur la tuile et le rail | Vitest |
| E04-REQ-35 | Parcours au clavier : retourner, juger, recommencer | Focus visible, placé sur le verso puis la carte suivante ; verso annoncé | Playwright |
| E04-REQ-36 | Clair, sombre, 390 px, textes aux bornes | Aucun débordement horizontal ; section Cartes dans `DESIGN.md` | Playwright, relecture |

Verify: Sur le cours synthétique, au clavier, en clair puis en sombre et à 390 px : juger toutes les cartes, voir les sources et le bilan, revoir les cartes à revoir, recharger et retrouver ses jugements.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-cartes-memoire/epic-cartes-memoire.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-4, AD-6, AD-11, AD-16)

## Notes

- Reprendre la disposition et le code de l'écran QCM sans copie ; aucune nouvelle dépendance.
- La fiche mène aux cartes comme aux QCM : rail (en-tête en écran étroit) et carte de fin de chapitre.
- Un support `to-generate` et un support périmé gardent les règles des QCM.
- Les données du parcours sont le `cards.json` qu'écrit l'étape `cards` sur un faux Claude ; un test vérifie leur égalité.
- Faire relire l'accessibilité dans cette session.
