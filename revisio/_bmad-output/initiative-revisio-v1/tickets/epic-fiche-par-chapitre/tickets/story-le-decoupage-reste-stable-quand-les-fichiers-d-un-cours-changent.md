---
id: 6
type: story
title: "Le découpage reste stable quand les fichiers d'un cours changent"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-09"]
okrs: []
invariants: ["INV-11"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [5]
refined: true
hitl: false
risk: high
---

# Le découpage reste stable quand les fichiers d'un cours changent

## Description

Un cours complété, renommé ou redécoupé garde les identifiants et les chapitres des diapos inchangées.

## Requirements

- **E01-REQ-09 — Alignement:** WHEN un fichier change, Revisio shall garder identifiant et chapitre de chaque diapo inchangée, sans appel à Claude.
- **E01-REQ-09 — Insertion interne:** WHEN des diapos sont ajoutées entre deux diapos d'un chapitre, Revisio shall les rattacher à ce chapitre.
- **E01-REQ-09 — Aux bords:** WHEN des diapos sont ajoutées à un bord, Revisio shall envoyer à Claude ces seules diapos à classer.
- **E01-REQ-09 — Nouveau document:** WHEN un document est ajouté, Revisio shall découper uniquement ce document.
- **E01-REQ-09 — Renommage:** WHEN un document disparu partage plus de la moitié de ses diapos, Revisio shall le reconnaître renommé.
- **E01-REQ-09 — Retrait:** WHEN un chapitre n'a plus de diapo, Revisio shall le marquer retiré, le nommer et conserver ses fichiers.
- **E01-REQ-09 — Retour:** WHEN les mêmes diapos reviennent, Revisio shall rétablir le chapitre retiré sous son identifiant.
- **E01-REQ-09 — Redécoupage:** WHERE `--resplit` est donné, Revisio shall reprendre l'identifiant du chapitre qui partage le plus de diapos.
- **E01-REQ-09 — revisio.json modifié:** WHEN les plages de `revisio.json` changent, Revisio shall les appliquer.

## Invariants & Boundaries

- Binding invariants: `INV-11`
- Must not change: `--force` ne refait jamais le découpage.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-09 | Insertion interne | Aucun appel, identifiants inchangés | Test Vitest |
| E01-REQ-09 | Ajout en fin de document | Un appel limité aux diapos ajoutées | Test Vitest, faux `ClaudeClient` |
| E01-REQ-09 | Fichier renommé | Même document, mêmes chapitres | Test Vitest |
| E01-REQ-09 | Chapitre supprimé puis rétabli | Marqué retiré, puis même identifiant | Test Vitest |
| E01-REQ-09 | `--resplit` | Identifiants repris, aucun servi deux fois | Test Vitest |

Verify: Après insertion d'une diapo dans un `.pptx` synthétique, `--split-only` affiche les mêmes chapitres.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-15)

## Notes

- Risk: une erreur déplace des chapitres déjà révisés. Contrôle en plus : rejouer l'insertion sur une copie d'un `.pptx` du cours test.
- Ticket 1.5 : le découpage périmé échoue (changedDocuments, applySettings dans steps/chapters.ts) ; une plage retirée de revisio.json n'est pas détectée et son titre reste.
