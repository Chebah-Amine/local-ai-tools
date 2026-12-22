---
id: 2
type: story
title: "La commande generate prépare les diapos d'un cours PowerPoint"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-03", "E01-REQ-05"]
okrs: []
invariants: ["INV-8"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1]
refined: true
hitl: false
risk: medium
---

# La commande generate prépare les diapos d'un cours PowerPoint

## Description

`npm run generate -- <course-slug>` lit les `.pptx` du cours et dépose dans `work/` le texte, les notes et l'image de chaque diapo.

## Requirements

- **E01-REQ-03 — Documents:** WHEN `generate` démarre, Revisio shall traiter chaque `.pptx` à la racine du cours, dans l'ordre naturel des noms.
- **E01-REQ-03 — Texte:** WHEN un `.pptx` est lu, Revisio shall écrire dans `work/` le titre, le texte et les notes de chaque diapo.
- **E01-REQ-03 — Images:** WHEN un `.pptx` est lu, Revisio shall exporter par PowerPoint une image PNG de chaque diapo, masquées comprises.
- **E01-REQ-03 — Empreinte:** Revisio shall calculer pour chaque diapo une empreinte du texte, des notes et du dessin.
- **E01-REQ-03 — Insertion:** WHEN une diapo est insérée, l'empreinte shall rester identique pour chaque autre diapo.
- **E01-REQ-03 — Sources intactes:** Revisio shall lire `cours/` sans y écrire.
- **E01-REQ-05 — Sans PowerPoint:** IF PowerPoint est absent, THEN `generate` shall s'arrêter, demander un PDF et sortir avec un code non nul.
- **E01-REQ-03 — Cours inconnu:** IF le dossier du cours est absent ou sans document, THEN `generate` shall afficher la raison et sortir en erreur.

## Invariants & Boundaries

- Binding invariants: `INV-8`
- Must not change: Le workflow CI reste vert sous Linux.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-03 | `.pptx` synthétique avec notes et diapo masquée | Texte et notes de chaque position dans `work/` | Test Vitest, faux `SlideRenderer` |
| E01-REQ-03 | Même fichier avec une diapo insérée au milieu | Empreintes des autres diapos inchangées | Test Vitest |
| E01-REQ-05 | `SlideRenderer` signale PowerPoint absent | Message demandant un PDF, code non nul | Test négatif |
| E01-REQ-03 | Cours test sur le poste Windows | 122 images PNG | Test d'intégration local, ignoré hors Windows |

Verify: `npm run generate -- "<cours test>"` remplit `work/` avec 122 diapos en texte et image.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-3, AD-14, AD-15)

## Notes

- Assumption: la commande s'arrête après la préparation tant que les étapes suivantes n'existent pas.
- Assumption: le calcul exact de l'empreinte est choisi à la construction, couvert par le test d'insertion.
