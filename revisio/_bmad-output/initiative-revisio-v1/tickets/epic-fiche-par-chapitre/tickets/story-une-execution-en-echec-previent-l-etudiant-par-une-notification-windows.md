---
id: 4
type: story
title: "Une exécution en échec prévient l'étudiant par une notification Windows"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-12"]
okrs: []
invariants: ["INV-7"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [3]
refined: true
hitl: false
risk: medium
---

# Une exécution en échec prévient l'étudiant par une notification Windows

## Description

Quand `generate` échoue, l'étudiant reçoit une notification Windows et le terminal affiche le même bilan.

## Requirements

- **E01-REQ-12 — Une seule:** WHEN une exécution est interrompue ou compte un échec, Revisio shall envoyer exactement une notification à la fin.
- **E01-REQ-12 — Contenu:** La notification shall nommer le cours, le nombre de supports échoués et un échec de découpage, sans contenu du cours.
- **E01-REQ-12 — Succès:** WHEN une exécution ne compte aucun échec, Revisio shall n'envoyer aucune notification.
- **E01-REQ-12 — Terminal:** WHEN une exécution échoue, `generate` shall afficher le même bilan et sortir avec un code non nul.
- **E01-REQ-12 — Notification en panne:** IF la notification échoue, THEN `generate` shall le signaler dans le terminal.
- **E01-REQ-12 — Sans dépendance:** `Notifier` shall utiliser un script PowerShell, sans paquet npm ajouté.

## Invariants & Boundaries

- Binding invariants: `INV-7`
- Must not change: Les codes de sortie et messages de la préparation.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-12 | Préparation en échec, faux `Notifier` | Un seul envoi, code non nul | Test Vitest |
| E01-REQ-12 | Exécution réussie | Aucun envoi | Test Vitest |
| E01-REQ-12 | Faux `Notifier` qui échoue | Message dans le terminal | Test négatif |
| E01-REQ-12 | Poste Windows | La commande PowerShell réussit | Test d'intégration local |

Verify: Sur le poste Windows, `generate` sur un cours vide fait apparaître une notification.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-12)

## Notes

- Decision: (2026-12-22) Le moyen de notification est non vérifié selon l'architecture ; cette story le prouve.
- Assumption: le constructeur prouve l'envoi par le code de retour PowerShell ; l'affichage à l'écran est constaté par l'étudiant à la story de mesure.
