---
id: 3
type: story
title: "L'étudiant révise en écran étroit, avec les transitions, et juge les écrans"
parent: "epic-design-interface"
covers: ["E05-REQ-11", "E05-REQ-12", "E05-REQ-13", "E05-REQ-14", "E05-REQ-16"]
okrs: ["OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2]
refined: true
hitl: true
risk: low
---

# L'étudiant révise en écran étroit, avec les transitions, et juge les écrans

## Description

La fiche s'adapte aux écrans étroits et les déplacements sont animés ; l'étudiant remplit ensuite la grille d'OKR-6 sur ses vraies fiches.

## Requirements

- **E05-REQ-11 (OKR-5) — Téléphone:** WHILE la fenêtre mesure au plus 899 px, l'interface shall appliquer la disposition étroite de `DESIGN.md`.
- **E05-REQ-12 — Mouvement:** WHEN l'adresse change, l'interface shall jouer la transition décrite dans `DESIGN.md#Navigation`.
- **E05-REQ-13 — Mouvement réduit:** IF le système demande un mouvement réduit, THEN l'interface shall n'exécuter ni animation ni transition.
- **E05-REQ-14 — Accessibilité:** L'interface shall respecter le contraste, le clavier et les noms de `DESIGN.md#Accessibility`.
- **E05-REQ-16 (OKR-6) — Grille:** WHEN les écrans sont livrés, la validation d'E05 shall relever quatre réponses oui ou non par écran et par thème.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-13`
- Must not change: Disposition au-delà de 899 px, adresses des sections, contenu des fiches.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-11 | Fiche à 390 px et 800 px | En-tête sans liste, barre d'étapes collée, barre flottante ; à 640 px au plus, tableaux en blocs | Playwright |
| E05-REQ-11 | Bouton « n / N » puis Échap | Sommaire ouvert puis fermé | Playwright |
| E05-REQ-12 | Section suivante, précédente, changement d'écran | Transition de `DESIGN.md` ; sans transitions de vue, écran net | Playwright |
| E05-REQ-13 | `prefers-reduced-motion: reduce` | Aucune animation ni transition | Playwright |
| E05-REQ-14 | Barre du téléphone | Flèches nommées, inactives aux bornes, focus `white` | Playwright |
| E05-REQ-16 | Vraies fiches de l'étudiant | Grille par écran et par thème : agréable à relire, cohérent, moderne, dynamique | Étudiant |

Verify: À 390 px, parcourir une fiche par la barre flottante et le sommaire ; puis l'étudiant répond à la grille sur chaque écran, en clair et en sombre.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-design-interface/epic-design-interface.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-16)

## Notes

- Risque `low` : présentation seule, sans effet sur les données.
- Étape humaine : l'étudiant remplit la grille après la construction ; un « non » devient un bug.
- Captures de vraies fiches : dans `work/_design/`, jamais commitées.
- Maquette de référence, hors git : `work/_design/direction-b.html`.
- 5.2 laisse : sous 899 px la liste des sections reste dans le rail (à masquer avec la barre) ; correction et tableaux ne sont pas empilés sous 640 px ; Maj + flèche change aussi de section.
