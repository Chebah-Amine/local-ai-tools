---
id: 1
type: story
title: "Le gras dans un mot s'affiche, et les styles sont rangés par écran"
parent: "epic-schemas-travailles"
covers: ["E02-REQ-24", "E02-REQ-25"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-5", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: ["5.3"]
refined: true
hitl: false
risk: low
---

# Le gras dans un mot s'affiche, et les styles sont rangés par écran

## Description

La fiche affiche le gras placé dans un mot, et `app.css` est découpé par écran avant le premier écran de schéma.

## Requirements

- **E02-REQ-24 — Gras dans un mot:** WHEN un texte contient `**C**omprendre`, l'interface shall afficher « C » en gras, sans astérisques.
- **E02-REQ-25 — Styles par écran:** L'interface shall tenir ses styles dans un fichier par écran, avec un rendu inchangé.

## Invariants & Boundaries

- Binding invariants: `INV-5`, `INV-13`
- Must not change: Puissances `x**2`, `(1+r)**-n` affichées telles quelles ; aucune règle CSS ne change d'effet ; consignes et format intacts.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-24 | `**C**omprendre`, `le **S**ystème` | Lettre en gras, aucun astérisque | Vitest |
| E02-REQ-24 | `x**2 + y**2`, `(1+r)**-n`, `2**n et 3**m` | Texte inchangé | Vitest |
| E02-REQ-25 | Écrans cours, chapitres, fiche, messages ; large et étroit ; clair et sombre | Rendu identique | Vitest et Playwright existants |

Verify: Une fiche synthétique avec `**C**omprendre` et `x**2 + y**2` affiche « C » en gras et la puissance telle quelle ; les parcours existants passent.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-13, AD-16)

## Notes

- Constats D1 et C1 de la rétrospective E05.
- L'ordre des règles CSS compte : le découpage garde l'ordre de cascade, mouvement réduit en dernier.
- `tests/ui/design.test.ts` lit `app.css` par son nom : l'adapter sans affaiblir ce qu'il vérifie.
