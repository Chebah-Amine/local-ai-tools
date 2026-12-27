---
id: 5
type: story
title: "L'étudiant génère les schémas du cours test et les juge"
parent: "epic-schemas-travailles"
covers: ["E02-REQ-23"]
okrs: ["OKR-4", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-8", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [3, 4]
refined: true
hitl: true
risk: medium
---

# L'étudiant génère les schémas du cours test et les juge

## Description

L'étudiant lance la vraie génération, d'abord sur un chapitre puis sur le cours test, juge les schémas et les écrans, et relève les tokens. Étape humaine.

## Requirements

- **E02-REQ-23 (OKR-4, OKR-6) — Jugement:** WHEN les schémas du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-8`, `INV-13`
- Must not change: Aucune fiche régénérée ; aucun contenu de cours dans le dépôt.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-23 | `npm run generate -- dynamique-des-systemes --chapter <id> --support diagrams` | Schémas d'un chapitre, fiche inchangée ; l'étudiant dit s'il continue | Étudiant |
| E02-REQ-23 | Même commande sans `--chapter` | Schémas des quatre chapitres ; oui ou non par chapitre (seuil : 3 sur 4) | Étudiant |
| E02-REQ-23 | Fiche avec schémas, clair et sombre | Grille : agréable à relire, cohérent, moderne, dynamique | Étudiant |
| E02-REQ-23 | `npm run tokens -- dynamique-des-systemes` | Tokens des schémas notés ici et par chapitre | CLI |

Verify: Les quatre chapitres du cours test ont un jugement oui ou non sur leurs schémas, la grille d'OKR-6 est remplie et les tokens des schémas sont notés.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-8, AD-9, AD-10, AD-13)

## Notes

- Toujours avec `--support diagrams` et sans `--force` : les fiches ne sont pas retouchées.
- Un « non » devient un bug. Sous 70 % de chapitres suffisants, rouvrir AD-8.
- Captures de vraies fiches dans `work/_design/`, jamais commitées.
