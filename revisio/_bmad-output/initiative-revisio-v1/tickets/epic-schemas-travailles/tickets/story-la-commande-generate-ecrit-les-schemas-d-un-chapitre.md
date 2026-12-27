---
id: 2
type: story
title: "La commande generate écrit les schémas d'un chapitre, contrôlés par le code"
parent: "epic-schemas-travailles"
covers: ["E02-REQ-01", "E02-REQ-02", "E02-REQ-03", "E02-REQ-04", "E02-REQ-05", "E02-REQ-06", "E02-REQ-07", "E02-REQ-08", "E02-REQ-09", "E02-REQ-14", "E02-REQ-15", "E02-REQ-16"]
okrs: ["OKR-1", "OKR-4"]
invariants: ["INV-1", "INV-2", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1, "1.9", "5.3"]
refined: true
hitl: false
risk: high
---

# La commande generate écrit les schémas d'un chapitre, contrôlés par le code

## Description

`generate` produit, à partir de chaque fiche vérifiée, des schémas en SVG restreint que le code contrôle et habille, sans toucher aux fiches.

## Requirements

- **E02-REQ-01 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les schémas de chaque chapitre dont la fiche est `ready`.
- **E02-REQ-02 — Schémas seuls:** WHEN `--support diagrams` est donné, Revisio shall générer les seuls schémas, sans appel pour les fiches.
- **E02-REQ-03 — Fiches intactes:** Revisio shall laisser inchangés les consignes, le format et l'empreinte des fiches, qui restent `ready`.
- **E02-REQ-04 — Entrée:** L'étape `diagrams` shall envoyer à Claude la fiche vérifiée et les seules images des diapos qu'elle cite.
- **E02-REQ-05 — Contenu:** Chaque schéma shall porter un titre, une idée, un texte alternatif, des identifiants d'éléments et un corps SVG.
- **E02-REQ-06 — Nombre:** L'étape `diagrams` shall retenir de 1 à `maxDiagrams` schémas par chapitre, 3 par défaut.
- **E02-REQ-07 — Citations:** IF un schéma cite un identifiant absent ou un complément, THEN Revisio shall le refuser.
- **E02-REQ-08 — SVG restreint:** IF un corps SVG emploie une balise, un attribut, une couleur ou une police hors liste, THEN Revisio shall le refuser.
- **E02-REQ-09 — Habillage:** `wrapDiagram` shall colorer chaque schéma avec la teinte de son chapitre, en clair et en sombre.
- **E02-REQ-14 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E02-REQ-15 — Tokens:** Revisio shall enregistrer chaque appel des schémas sous `diagrams`, hors du score d'OKR-2.
- **E02-REQ-16 — Échec signalé:** IF des schémas échouent, THEN Revisio shall les compter dans la notification de l'exécution.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-4`, `INV-5`, `INV-6`, `INV-7`, `INV-8`, `INV-9`, `INV-10`, `INV-11`
- Must not change: `prompts/notes.md`, `review.md`, `repair.md`, `notes.ts` et l'empreinte des fiches ; leur moindre changement ferait tout régénérer.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E02-REQ-01 | `generate` sans `--support`, fiches à jour | Aucun appel de fiche, un appel de schémas par chapitre | Vitest, faux Claude |
| E02-REQ-02 | `--support notes` | Aucun appel de schémas | Vitest |
| E02-REQ-02 | `--support diagrams`, chapitre sans fiche `ready` | Chapitre ignoré et nommé, aucun appel | Vitest |
| E02-REQ-03 | Fiche écrite avant cette story, puis `generate` | `notes.json` inchangé au caractère près | Vitest |
| E02-REQ-04 | Fiche citant 2 diapos sur 5 | Claude reçoit 2 images | Vitest |
| E02-REQ-05, 06 | Réponse sans titre, ou avec 0 ou 4 schémas | Refus, support `failed` | Vitest |
| E02-REQ-07 | Identifiant inconnu ; complément cité | Schéma refusé | Vitest |
| E02-REQ-08 | `script`, `style`, `foreignObject`, `image`, `href`, `onload`, `fill`, `font-family` | Schéma refusé | Vitest |
| E02-REQ-09 | Schéma accepté, teintes 1 et 6, deux thèmes | SVG autonome aux couleurs de `design.ts` | Vitest |
| E02-REQ-14 | Seconde exécution ; puis fiche modifiée | Ignoré ; puis régénéré | Vitest |
| E02-REQ-15 | `npm run tokens` | Ligne « Schémas » comptée, hors « Score sans les schémas » | Vitest |
| E02-REQ-16 | Claude en échec sur un chapitre | Notification unique comptant le support, code non nul | Vitest |

Verify: Sur le cours synthétique avec un faux Claude, `npm run generate -- <cours> --support diagrams` écrit `diagrams.json` et son état, sans aucun appel de fiche.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-8, AD-10, AD-11, AD-12, AD-16)

## Notes

- Effet sur les tokens : un seul appel de rédaction par chapitre, sans relecture de fiche ni réécriture. La consigne demande peu de schémas et un SVG sobre.
- Un schéma refusé par le code échoue le support ; la réparation vient avec la story suivante.
- `maxDiagrams` et l'étape `diagrams` vont dans `revisio.config.json`, hors de l'empreinte des fiches.
- Consigne dans `prompts/`, avec les modèles génériques d'AD-8 (boucle causale, stocks et flux, courbe), dans la langue du cours.
- Police des schémas : pile système, ajoutée aux jetons (`DESIGN.md` et `design.ts`), car un SVG affiché par `<img>` ne charge pas la police de la page.
- `diagrams.json` garde une empreinte du contenu de sa fiche, sans les noms de documents, pour que l'interface détecte un schéma périmé sans les consignes.
- Contrôle au-delà des critères : relire les diff de `prompts/` et `src/format/notes.ts`, qui doivent être vides pour les fiches.
