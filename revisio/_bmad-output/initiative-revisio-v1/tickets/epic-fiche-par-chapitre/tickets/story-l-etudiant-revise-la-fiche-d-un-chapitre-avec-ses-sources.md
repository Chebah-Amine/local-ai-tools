---
id: 11
type: story
title: "L'étudiant révise la fiche d'un chapitre avec ses sources"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-23"]
okrs: ["OKR-5"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [10]
refined: true
hitl: false
risk: medium
---

# L'étudiant révise la fiche d'un chapitre avec ses sources

## Description

La fiche d'un chapitre s'affiche avec ses blocs, la source de chaque élément, les Compléments à part et les Corrections.

## Requirements

- **E01-REQ-23 — Blocs (OKR-5):** WHEN un chapitre prêt s'ouvre, l'interface shall afficher paragraphes, listes, tableaux, définitions et pièges.
- **E01-REQ-23 — Formules:** L'interface shall afficher chaque formule en MathML par KaTeX, avec `trust` à `false`.
- **E01-REQ-23 — Sources:** L'interface shall afficher la source de chaque élément avec la position actuelle lue dans `course.json`.
- **E01-REQ-23 — Diapo retirée:** IF une diapo citée est retirée, THEN l'interface shall afficher sa dernière position, signalée retirée.
- **E01-REQ-23 — Compléments:** L'interface shall afficher chaque « Complément » séparé du contenu du cours.
- **E01-REQ-23 — Corrections:** L'interface shall afficher l'énoncé du cours, la « Correction » et sa raison.
- **E01-REQ-23 — Retraits:** IF des éléments ont été retirés, THEN l'interface shall afficher leur nombre.
- **E01-REQ-23 — Texte:** L'interface shall interpréter seulement `**gras**` et `` `code` ``, jamais du HTML.
- **E01-REQ-23 — Échec de mise à jour:** IF la dernière tentative a échoué, THEN l'interface shall afficher la version valide avec la marque d'échec.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`
- Must not change: La navigation par cours et chapitre.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-23 | Fiche synthétique avec chaque bloc, un Complément, une Correction, un retrait | Tout est affiché, Complément à part | Parcours Playwright |
| E01-REQ-23 | Texte contenant `<img onerror>` | Affiché en clair | Test négatif |
| E01-REQ-23 | Source sur une diapo retirée | Position signalée retirée | Test Vitest |

Verify: Ouvrir un chapitre synthétique et retrouver pour chaque affirmation sa diapo ou ses notes.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-3, AD-5, AD-11)

## Notes

- removals de notes.status.json ne vaut pour la fiche affichee que si l'etat est ready ; apres un echec, le nombre est inconnu (le format ecrit ne le garde pas).
