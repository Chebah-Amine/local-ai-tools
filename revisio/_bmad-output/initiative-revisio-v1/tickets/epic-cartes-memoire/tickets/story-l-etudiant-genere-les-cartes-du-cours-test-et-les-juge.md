---
id: 3
type: story
title: "L'étudiant génère les cartes du cours test et les juge"
parent: "epic-cartes-memoire"
covers: ["E04-REQ-37", "E04-REQ-38", "E04-REQ-39", "E04-REQ-40"]
okrs: ["OKR-2", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-8", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2, "3.4"]
refined: true
hitl: true
risk: medium
---

# L'étudiant génère les cartes du cours test et les juge

## Description

Étape humaine : l'étudiant essaie les cartes sur un chapitre, génère les autres, juge cartes et écran, et lit le score d'OKR-2.

## Requirements

- **E04-REQ-37 (OKR-2) — Essai:** WHEN les cartes d'un premier chapitre existent, l'étudiant shall noter leur jugement et leurs tokens avant les autres.
- **E04-REQ-38 (OKR-5, OKR-6) — Jugement:** WHEN les cartes du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.
- **E04-REQ-39 (OKR-2) — Relevé:** WHEN les QCM et les cartes du cours test existent, l'étudiant shall noter le score et le nombre de cartes.
- **E04-REQ-40 — Comparaison:** IF un modèle ou un effort change, THEN l'étudiant shall consigner modèles, tokens et critère de jugement dans le ticket.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-8`, `INV-13`
- Must not change: Aucune fiche, aucun schéma ni aucun QCM régénéré ; aucun contenu de cours dans le dépôt.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-37 | `npm run generate -- <cours> --chapter <id> --support cards`, puis `npm run tokens -- <cours>` | Cartes d'un chapitre ; jugement et tokens notés ; l'étudiant dit s'il continue | Étudiant |
| E04-REQ-38 | Même génération sans `--chapter` ; écran en clair et sombre | Oui ou non par chapitre ; grille remplie | Étudiant |
| E04-REQ-39 | `npm run tokens -- <cours>` | Score face à 39 500 et nombre de cartes face à 142 | CLI |
| E04-REQ-40 | Changement de modèle ou d'effort | Comparaison consignée, sans contenu de cours | Étudiant |

Verify: Les quatre chapitres ont un jugement oui ou non sur leurs cartes, la grille d'OKR-6 est remplie, le score et le nombre de cartes sont notés.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-cartes-memoire/epic-cartes-memoire.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-6, AD-7, AD-10, AD-13)

## Notes

- Toujours avec `--support cards` et sans `--force`.
- Budget par chapitre : (39 500 − score des QCM des quatre chapitres) / 4. Au-delà, baisser l'effort avant de réduire les cartes.
- Le modèle n'entre pas dans l'empreinte : après un changement, régénérer le seul chapitre d'essai avec `--force`.
- Consigner ici chaque réponse de l'étudiant dès qu'elle est donnée, même partielle. Un « non » devient un bug.
