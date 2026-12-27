---
id: 1
type: story
title: "Les cours et les chapitres s'affichent dans le nouveau design"
parent: "epic-design-interface"
covers: ["E05-REQ-01", "E05-REQ-02", "E05-REQ-03", "E05-REQ-04", "E05-REQ-05", "E05-REQ-06", "E05-REQ-07", "E05-REQ-11", "E05-REQ-14", "E05-REQ-15"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: ["1.11"]
refined: true
hitl: false
risk: medium
---

# Les cours et les chapitres s'affichent dans le nouveau design

## Description

Les écrans « Cours », « Chapitres » et les messages suivent « Pas à pas », en clair et en sombre, sur les jetons et la police que la fiche reprendra.

## Requirements

- **E05-REQ-01 — Jetons:** L'interface shall tirer chaque couleur, police et durée de `src/format/design.ts`, concordant avec `DESIGN.md`.
- **E05-REQ-02 — Thème:** L'interface shall suivre le thème clair ou sombre du système.
- **E05-REQ-03 — Police:** L'interface shall afficher son texte en Atkinson Hyperlegible Next, servie par le serveur local.
- **E05-REQ-04 — Cours:** WHEN l'étudiant ouvre `#/`, l'interface shall afficher l'écran « Cours » de `DESIGN.md`.
- **E05-REQ-05 — Chapitres:** WHEN l'étudiant ouvre un cours, l'interface shall afficher ses chapitres en tuiles selon `DESIGN.md`.
- **E05-REQ-06 — États:** IF un état listé dans `DESIGN.md#States` survient, THEN l'interface shall afficher la présentation de cet état.
- **E05-REQ-07 — Couleur:** L'interface shall choisir la couleur de chaque chapitre par son rang dans le cours.
- **E05-REQ-14 — Accessibilité:** L'interface shall respecter le contraste, le clavier et les noms de `DESIGN.md#Accessibility`.
- **E05-REQ-15 — Données intactes:** L'interface shall afficher les fiches existantes sans changement de format, de consigne ni de génération.
- **E05-REQ-11 — Écrans étroits:** WHILE la fenêtre mesure au plus 640 px, l'écran « Cours » shall placer les bandes au-dessus du titre.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-13`
- Must not change: Format, génération, serveur en lecture seule, CSP `default-src 'self'`, aucune requête externe, affichage de la fiche (seuls ses messages changent).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-01 | `design.ts` face à `DESIGN.md` | Valeurs identiques ; aucune couleur, police ni durée ailleurs dans `src/ui` | Vitest |
| E05-REQ-02 | Thème système clair puis sombre | Fond `bg` puis `bg-dark` | Playwright |
| E05-REQ-03 | Chargement de l'accueil | Police `.woff2` servie localement, licence versionnée | Playwright |
| E05-REQ-04/05/07 | Cours synthétique à cinq chapitres | Cartes, tuiles, couleurs dans l'ordre des rangs, tuile sans fiche sans lien | Playwright |
| E05-REQ-06 | Aucun cours, serveur coupé, cours inconnu | Textes de `DESIGN.md#States` | Playwright |
| E05-REQ-11 | Fenêtre de 390 px | Bandes au-dessus du titre, sans défilement horizontal | Playwright |
| E05-REQ-14 | Parcours au clavier | Liens atteints par Tab, focus de 3 px, décor masqué | Playwright |
| E05-REQ-15 | Données synthétiques existantes | Lues sans modification | Parcours existants |

Verify: Sur le cours synthétique, la liste des cours et les chapitres s'affichent en cartes et tuiles colorées, en thème clair puis sombre.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-design-interface/epic-design-interface.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-16)

## Notes

- Risque `medium` : les deux autres stories reposent sur les jetons.
- Decision: 2026-12-27, le rang d'un chapitre est sa position, à partir de 0, dans la liste affichée du cours.
- La CSP bloque les éléments `<style>` et les attributs `style` écrits dans le HTML ; les propriétés CSS posées par script (CSSOM) passent.
- Police : `work/_design/src/fonts/` (hors git) ou le paquet `@fontsource-variable/atkinson-hyperlegible-next`, qui porte la licence OFL.
- Maquette de référence, hors git et jamais commitée : `work/_design/direction-b.html`.
