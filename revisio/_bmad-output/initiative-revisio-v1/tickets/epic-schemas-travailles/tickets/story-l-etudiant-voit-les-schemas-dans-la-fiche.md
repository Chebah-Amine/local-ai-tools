---
id: 4
type: story
title: "L'étudiant voit les schémas dans la fiche"
parent: "epic-schemas-travailles"
covers: ["E02-REQ-17", "E02-REQ-18", "E02-REQ-19", "E02-REQ-20", "E02-REQ-21", "E02-REQ-22"]
okrs: ["OKR-4", "OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-12", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1, 2, "5.3"]
refined: true
hitl: false
risk: medium
---

# L'étudiant voit les schémas dans la fiche

## Description

Chaque schéma vérifié apparaît dans sa section de fiche, dans la couleur du chapitre, en clair et en sombre, avec son titre et ses sources.

## Requirements

- **E02-REQ-17 (OKR-5) — Place:** L'interface shall afficher chaque schéma dans la fiche, après le dernier élément qu'il cite.
- **E02-REQ-18 — Légende:** L'interface shall afficher avec chaque schéma son titre et les sources des éléments cités.
- **E02-REQ-19 — Correction:** WHERE un schéma cite une correction, l'interface shall afficher la mention « Correction » avec ce schéma.
- **E02-REQ-20 — Périmé:** IF la fiche affichée diffère de celle des schémas, THEN l'interface shall n'en afficher aucun.
- **E02-REQ-21 — État:** L'interface shall afficher l'état des schémas de chaque chapitre sans bloquer la lecture de la fiche.
- **E02-REQ-22 — Largeur et lecteurs:** L'interface shall ajuster chaque schéma à la largeur de lecture, avec son texte alternatif.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-12`, `INV-13`
- Must not change: Une fiche sans schémas s'affiche comme avant ; adresses, sections et navigation ; format et génération des fiches.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-17 | Schéma citant des éléments de deux sections | Affiché une fois, après le dernier cité | Vitest et Playwright |
| E02-REQ-18 | Éléments citant diapos 4 et 5 | Titre et étiquettes « diapo 4 », « diapo 5 » | Playwright |
| E02-REQ-19 | Schéma citant une correction | Mention « Correction » | Playwright |
| E02-REQ-20 | Fiche modifiée après les schémas | Aucun schéma, état « à générer » | Vitest |
| E02-REQ-21 | `failed` sans fichier ; `failed` avec fichier ; version de format inconnue | « échoué » ; schémas affichés, « échec de la mise à jour » ; « à régénérer » ; fiche lisible | Vitest et Playwright |
| E02-REQ-22 | 390 px et 1280 px | Aucun débordement horizontal de page, image nommée par le texte alternatif | Playwright |
| E02-REQ-22 | Flèches gauche et droite, Tab, avec un schéma dans la section | Navigation inchangée, aucun focus perdu | Playwright |

Verify: Sur le cours synthétique, la fiche montre le schéma stylé sous son élément, en clair puis en sombre, avec la politique de sécurité du serveur.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-4, AD-6, AD-8, AD-11, AD-16)

## Notes

- Le schéma s'affiche dans un `<img>` (AD-8). La politique `default-src 'self'` bloque `data:` et `blob:` : ouvrir seulement `img-src`, et vérifier en e2e que les styles du SVG s'appliquent.
- Bloc de schéma : jetons et formes de `DESIGN.md`, à y décrire dans « Components » et « States ».
- Faire relire l'accessibilité dans la revue de la story (action A4 de la rétrospective E05).
- Après un changement d'adresse, les assertions Playwright réessaient (transition de vue).
- Schémas périmés : comparer notesHash (src/format/diagrams.ts) à la fiche affichée ; diagrams.json reste sur le disque quand la fiche n'est plus prête ou citable.
- diagrams.json peut ne contenir que les schémas acceptés, avec un statut failed (2.3) : afficher ceux-ci avec l'état.
