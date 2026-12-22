---
id: 8
type: story
title: "La fiche est relue et réparée avant d'être publiée"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-16", "E01-REQ-17"]
okrs: ["OKR-2", "OKR-3"]
invariants: ["INV-1", "INV-2", "INV-3"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [7]
refined: true
hitl: false
risk: high
---

# La fiche est relue et réparée avant d'être publiée

## Description

Un appel neuf relit chaque fiche, Claude répare les éléments en défaut et ce qui reste faux est retiré et compté.

## Requirements

- **E01-REQ-16 — Relecture:** WHEN la fiche passe le code, Revisio shall envoyer fiche, sources et images à un appel neuf.
- **E01-REQ-16 — Défauts:** La relecture shall rendre uniquement : affirmation non soutenue, source fausse, `visual` non confirmé, Complément non signalé.
- **E01-REQ-17 — Réparation:** WHEN des défauts existent, Revisio shall faire réécrire uniquement les éléments en défaut, 2 fois au plus.
- **E01-REQ-17 — Recontrôle:** WHEN un élément est réparé, Revisio shall lui appliquer les contrôles du code.
- **E01-REQ-17 — Retrait:** IF un élément reste en défaut après 2 réparations, THEN Revisio shall le retirer et enregistrer le nombre.
- **E01-REQ-17 — Fiche vide:** IF aucun élément ne reste, THEN Revisio shall marquer le support `failed`.
- **E01-REQ-16 — Relecture en panne:** IF la relecture échoue, THEN Revisio shall marquer le support `failed` sans publier la fiche.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`
- Must not change: Les contrôles du code et le format de la fiche.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-16 | Relecture sans défaut | État `ready`, 0 retrait | Test Vitest |
| E01-REQ-17 | Un défaut corrigé à la première réparation | Seul cet élément change | Test Vitest |
| E01-REQ-17 | Un défaut persistant | Élément absent, retraits = 1 | Test négatif |
| E01-REQ-16 | Relecture en erreur | État `failed` | Test négatif |

Verify: Avec des réponses enregistrées contenant une fausse source persistante, la fiche publiée ne la contient pas.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-7, AD-10)

## Notes

- Risk: porte OKR-3 et toutes les fiches dérivées des épiques suivantes. Contrôle en plus : injecter une source fausse dans un chapitre réel et vérifier que la relecture la signale.
