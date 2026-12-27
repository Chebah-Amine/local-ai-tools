---
id: 3
type: story
title: "Chaque schéma est vérifié sur son rendu avant d'être publié"
parent: "epic-schemas-travailles"
covers: ["E02-REQ-10", "E02-REQ-11", "E02-REQ-12", "E02-REQ-13"]
okrs: ["OKR-4"]
invariants: ["INV-1", "INV-7", "INV-9", "INV-10"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2]
refined: true
hitl: false
risk: high
---

# Chaque schéma est vérifié sur son rendu avant d'être publié

## Description

Un schéma n'est publié qu'après un rendu dans Edge sans débordement ni chevauchement et un oui d'une relecture de l'image ; seul un schéma refusé est réécrit.

## Requirements

- **E02-REQ-10 — Rendu:** IF, au rendu dans Edge, un texte déborde ou en chevauche un autre, THEN Revisio shall refuser le schéma.
- **E02-REQ-11 — Relecture:** Un appel neuf shall juger chaque image par oui ou non : idée montrée, exactitude, lisibilité, plus qu'un réseau de mots.
- **E02-REQ-12 — Réparation:** WHEN un schéma est refusé, Revisio shall faire réécrire ce seul schéma, `maxRepairs` fois au plus.
- **E02-REQ-13 — Refus:** IF un schéma reste refusé, THEN Revisio shall marquer le support `failed` sans publier ce schéma.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-7`, `INV-9`, `INV-10`
- Must not change: Fiches, leurs consignes et leur empreinte ; les tests ni la CI n'appellent Claude ou Edge.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-10 | Texte hors du cadre ; deux textes superposés | Schéma refusé avec le défaut | Vitest, faux rendu |
| E02-REQ-10 | SVG synthétique rendu par Edge | Boîtes et PNG obtenus | Test local Windows, ignoré en CI |
| E02-REQ-11 | Schéma conforme au code | Un appel avec PNG, fiche et diapos citées ; réponse par critère | Vitest |
| E02-REQ-12 | Un schéma refusé sur deux | Réparation du seul refusé ; l'autre n'est ni réécrit ni relu | Vitest |
| E02-REQ-13 | Refus après 2 réparations, sans version `ready` pour cette fiche | Acceptés écrits, refusé absent, `failed` | Vitest |
| E02-REQ-13 | Refus après 2 réparations, avec version `ready` pour cette fiche | Ancienne version gardée | Vitest |
| E02-REQ-13 | Edge absent | Aucun schéma publié, `failed`, message clair | Vitest |

Verify: Avec un faux rendu et un faux Claude, un schéma qui déborde est réparé puis publié ; un schéma toujours refusé n'est pas publié et le support est `failed`.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-1, AD-9, AD-11)

## Notes

- `DiagramRenderer` est un port avec un faux ; l'adaptateur pilote Edge par `playwright-core` (AD-9), rendu en thème clair : la géométrie est la même en sombre.
- La relecture ne rend que oui ou non et une raison courte, pour peu de tokens.
- L'empreinte des schémas couvre aussi la consigne de relecture.
- Contrôle au-delà des critères : lancer le test local Edge avant la PR.
