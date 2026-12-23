---
id: 7
type: story
title: "La commande generate écrit la fiche sourcée d'un chapitre"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-13", "E01-REQ-14", "E01-REQ-15", "E01-REQ-18", "E01-REQ-25"]
okrs: ["OKR-2", "OKR-3"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-6", "INV-11"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [6]
refined: true
hitl: false
risk: high
---

# La commande generate écrit la fiche sourcée d'un chapitre

## Description

Chaque chapitre reçoit une fiche au format fixe dont chaque élément du cours cite une diapo ou des notes, contrôlées par le code.

## Requirements

- **E01-REQ-13 — Format:** `src/format` shall définir par Zod l'élément, ses blocs, la fiche, les états et le registre `SUPPORTS`.
- **E01-REQ-13 — Blocs:** La fiche shall admettre paragraphe, liste, tableau, formule, définition et piège.
- **E01-REQ-13 — Écriture:** WHEN la fiche est conforme, Revisio shall l'écrire avec `formatVersion` par fichier temporaire puis renommage.
- **E01-REQ-13 — Notes étudiant:** WHEN `notes/` contient des `.md`, `.txt` ou `.pdf`, Revisio shall les rattacher selon AD-14.
- **E01-REQ-13 — Langue:** Revisio shall demander la fiche dans la langue du cours, `fr` par défaut.
- **E01-REQ-14 — Nature:** IF un élément `course` n'a pas de source ou un `complement` en a une, THEN Revisio shall le refuser.
- **E01-REQ-14 — Correction:** La Correction shall porter l'énoncé du cours, sa source et la raison.
- **E01-REQ-15 — Citation (OKR-3):** IF la citation normalisée est absente du texte cité et non marquée `visual`, THEN l'élément shall être en défaut.
- **E01-REQ-15 — Portée:** IF un élément cite une diapo ou des notes hors de son chapitre, THEN l'élément shall être en défaut.
- **E01-REQ-13 — Formule:** IF KaTeX refuse une formule, THEN l'élément shall être en défaut.
- **E01-REQ-13 — Identifiants:** Revisio shall attribuer les identifiants d'éléments et remplacer chaque position citée par l'identifiant de diapo.
- **E01-REQ-18 — État:** WHEN une tentative finit, Revisio shall écrire `notes.status.json` avec `ready` ou `failed` et la raison.
- **E01-REQ-25 — Tokens (OKR-2):** Revisio shall rattacher les tokens de la rédaction au support `notes` de son chapitre.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`, `INV-4`, `INV-6`, `INV-11`
- Must not change: Le découpage figé et `course.status.json`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-13 | Réponse enregistrée conforme | `notes.json` et état `ready` | Test Vitest, faux `ClaudeClient` |
| E01-REQ-15 | Citation inventée ou diapo d'un autre chapitre | Élément en défaut | Test négatif |
| E01-REQ-14 | `complement` avec source | Refusé | Test négatif |
| E01-REQ-18 | Réponse hors schéma | État `failed`, aucun `notes.json` | Test négatif |

Verify: `generate` sur le cours synthétique écrit une fiche par chapitre, sources en identifiants de diapo.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-5, AD-7, AD-11, AD-14)

## Notes

- Risk: une source fausse trompe l'étudiant. Contrôle en plus : lire 5 sources d'une fiche réelle d'un chapitre.
- Assumption: jusqu'à la story de relecture, tout élément en défaut fait échouer le support.
- Assumption: champs exacts et longueur des citations sont choisis à la construction ; diapos toutes envoyées en image.
- Ticket 1.5 : --split-only est accepté mais sans effet dans generate.ts ; s'arrêter après le découpage quand il est donné.
- Ticket 1.6 : course.json garde les chapitres retirés (slides vide) et les diapos disparues (documents[].removed) ; ne pas les générer.
- Ticket 1.6 : les diapos d'un chapitre ne sont pas toujours contiguës (diapos déplacées dans le fichier) ; lire la liste chapters[].slides, pas une plage.
