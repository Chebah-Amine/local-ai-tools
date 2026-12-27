---
id: 2
type: story
title: "L'étudiant révise une fiche section par section dans le nouveau design"
parent: "epic-design-interface"
covers: ["E05-REQ-07", "E05-REQ-08", "E05-REQ-09", "E05-REQ-10", "E05-REQ-14", "E05-REQ-15"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1]
refined: true
hitl: false
risk: medium
---

# L'étudiant révise une fiche section par section dans le nouveau design

## Description

Sur ordinateur, la fiche montre une section par écran, avec le rail du chapitre, la carte « suivant » et les éléments de « Pas à pas ».

## Requirements

- **E05-REQ-07 — Couleur:** L'interface shall choisir la couleur de chaque chapitre par son rang dans le cours.
- **E05-REQ-08 (OKR-5) — Sections:** WHEN une fiche s'ouvre, l'interface shall afficher une seule section, désignée par l'adresse.
- **E05-REQ-09 — Navigation:** L'interface shall permettre de changer de section et de chapitre selon `DESIGN.md#Navigation`.
- **E05-REQ-10 — Éléments:** L'interface shall afficher chaque élément de fiche avec la forme et le libellé de `DESIGN.md#Components`.
- **E05-REQ-14 — Accessibilité:** L'interface shall respecter le contraste, le clavier et les noms de `DESIGN.md#Accessibility`.
- **E05-REQ-15 — Données intactes:** L'interface shall afficher les fiches existantes sans changement de format, de consigne ni de génération.
- **E05-REQ-08 — Adresse hors bornes:** IF `n` est non numérique ou nul, THEN l'interface shall afficher la section 1.
- **E05-REQ-08 — Section trop grande:** IF `n` dépasse le nombre de sections, THEN l'interface shall afficher la dernière section.
- **E05-REQ-10 — Espaces:** L'interface shall insérer les espaces insécables de `DESIGN.md#Typography`, hors code et formules.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-13`
- Must not change: Contenu affiché par E01-REQ-23 (sources, compléments, corrections, retraits, échec de mise à jour), écrans « Cours » et « Chapitres ».

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-08 | Fiche à plusieurs sections, `n` = 2, 0, x, 99 | Section 2, 1, 1, dernière ; « Précédent » du navigateur revient | Playwright |
| E05-REQ-09 | Rail, carte « suivant », flèches gauche et droite | Section ou chapitre suivant ; flèches sans effet avec Ctrl, Alt, Méta ou dans un tableau | Playwright |
| E05-REQ-07/10 | Fiche avec chaque élément | Formes et libellés de `DESIGN.md`, teinte du rang | Playwright |
| E05-REQ-10 | Texte avec `: ; ! ?` et code | Espaces insécables hors code | Vitest |
| E05-REQ-14 | Section courante, sources | `aria-current="step"`, « Source : » lu | Playwright |
| E05-REQ-15 | Fiches synthétiques existantes | Affichées sans régénération | Parcours existants |

Verify: Ouvrir un chapitre synthétique, parcourir ses sections au clavier et au clic jusqu'au chapitre suivant, et retrouver chaque source.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-design-interface/epic-design-interface.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-16)

## Notes

- Risque `medium` : la fiche est l'écran de révision principal.
- La carte « Chapitre suivant » dépend de la fiche du chapitre suivant ; la lire ne doit pas ajouter d'erreur console à l'ouverture d'une fiche.
- Maquette de référence, hors git et jamais commitée : `work/_design/direction-b.html`.
- 5.1 laisse : remonter en haut de page à tout changement d'adresse (seule la fiche le fait ; DESIGN.md#Navigation). La fiche garde sa mise en page d'avant, h3 et tailles dans app.css sous .reading.
