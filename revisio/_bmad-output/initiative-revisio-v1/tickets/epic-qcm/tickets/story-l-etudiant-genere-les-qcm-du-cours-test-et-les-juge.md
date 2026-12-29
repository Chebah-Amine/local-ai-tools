---
id: 4
type: story
title: "L'étudiant génère les QCM du cours test et les juge"
parent: "epic-qcm"
covers: ["E03-REQ-33", "E03-REQ-34"]
okrs: ["OKR-2", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-8", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2, 3]
refined: true
hitl: true
risk: medium
---

# L'étudiant génère les QCM du cours test et les juge

## Description

L'étudiant lance la vraie génération, d'abord sur un chapitre puis sur le cours test, juge les questions et l'écran, et relève les tokens. Étape humaine.

## Requirements

- **E03-REQ-33 (OKR-5, OKR-6) — Jugement:** WHEN les QCM du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.
- **E03-REQ-34 (OKR-2) — Relevé:** WHEN les QCM du cours test existent, l'étudiant shall noter leurs tokens et leur nombre de questions.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-8`, `INV-13`
- Must not change: Aucune fiche ni aucun schéma régénéré ; aucun contenu de cours dans le dépôt.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-33 | `npm run generate -- <cours> --chapter <id> --support quiz` | QCM d'un chapitre ; l'étudiant dit s'il continue | Étudiant |
| E03-REQ-33 | Même commande sans `--chapter` | QCM des quatre chapitres ; oui ou non par chapitre : questions utiles et exactes | Étudiant |
| E03-REQ-33 | Écran des QCM, clair et sombre | Grille : agréable à relire, cohérent, moderne, dynamique | Étudiant |
| E03-REQ-34 | `npm run tokens -- <cours>` | Tokens des QCM et nombre de questions notés ici, face à environ 4 900 tokens par chapitre | CLI |

Verify: Les quatre chapitres ont un jugement oui ou non sur leurs QCM, la grille d'OKR-6 est remplie, les tokens et le nombre de questions sont notés.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-qcm/epic-qcm.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-6, AD-7, AD-10, AD-13)

## Notes

- Toujours avec `--support quiz` et sans `--force`.
- Au-delà d'environ 4 900 tokens par chapitre (la moitié du seuil Passable), baisser l'effort avant de réduire les questions, avant E04.
- Consigner ici chaque réponse de l'étudiant dès qu'elle est donnée, même partielle (action A6 de la rétrospective E02).
- Un « non » devient un bug.
