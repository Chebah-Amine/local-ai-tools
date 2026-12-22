---
id: 3
type: story
title: "La commande generate prépare les pages d'un cours PDF"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-04"]
okrs: []
invariants: ["INV-8"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2]
refined: true
hitl: false
risk: low
---

# La commande generate prépare les pages d'un cours PDF

## Description

Un cours fourni en PDF est préparé comme un cours PowerPoint, sans PowerPoint.

## Requirements

- **E01-REQ-04 — Extraction:** WHEN un `.pdf` est à la racine du cours, Revisio shall écrire dans `work/` le texte et l'image PNG de chaque page.
- **E01-REQ-04 — Ordre:** Revisio shall ordonner les `.pdf` et les `.pptx` ensemble, dans l'ordre naturel des noms.
- **E01-REQ-04 — Empreinte:** Revisio shall calculer pour chaque page une empreinte indépendante de sa position.
- **E01-REQ-04 — Illisible:** IF un `.pdf` est illisible, THEN `generate` shall nommer le fichier et sortir avec un code non nul.

## Invariants & Boundaries

- Binding invariants: `INV-8`
- Must not change: La préparation des `.pptx`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-04 | PDF synthétique de 3 pages | 3 textes et 3 PNG | Test Vitest (tourne en CI) |
| E01-REQ-04 | Fichier `.pdf` corrompu | Nom du fichier affiché, code non nul | Test négatif |

Verify: `generate` sur un cours PDF synthétique produit une image et un texte par page.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-14, AD-15)
