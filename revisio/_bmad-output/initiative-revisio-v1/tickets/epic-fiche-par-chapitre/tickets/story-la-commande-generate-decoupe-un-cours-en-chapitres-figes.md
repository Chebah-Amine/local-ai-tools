---
id: 5
type: story
title: "La commande generate découpe un cours en chapitres figés"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-06", "E01-REQ-07", "E01-REQ-08", "E01-REQ-10", "E01-REQ-11", "E01-REQ-25"]
okrs: ["OKR-2"]
invariants: ["INV-9", "INV-11"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [4]
refined: true
hitl: false
risk: high
---

# La commande generate découpe un cours en chapitres figés

## Description

Claude propose les chapitres, le code les vérifie et les fige dans `course.json` ; `--split-only` les affiche avant de payer les fiches.

## Requirements

- **E01-REQ-11 — Appel:** `ClaudeClient` shall lancer `claude.exe` par `claude -p`, sans shell, avec les options d'AD-1.
- **E01-REQ-11 — Environnement:** `ClaudeClient` shall retirer `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` et `CLAUDE_CODE_USE_*`.
- **E01-REQ-11 — Réponse:** IF la réponse porte `is_error` ou viole le schéma Zod, THEN `ClaudeClient` shall rendre un échec.
- **E01-REQ-11 — Plafonds:** `ClaudeClient` shall appliquer modèle, effort, tours et durée maximale de `revisio.config.json`.
- **E01-REQ-06 — Détection:** WHEN un document n'a pas toutes ses plages, Revisio shall demander ses chapitres à Claude en un seul appel.
- **E01-REQ-06 — Contrôles:** IF la proposition enfreint un contrôle d'AD-14, THEN Revisio shall demander une réparation, 2 au plus.
- **E01-REQ-07 — Plages écrites:** WHERE `revisio.json` donne les plages d'un document, Revisio shall les appliquer sans appel à Claude.
- **E01-REQ-08 — Figer:** WHEN le découpage est accepté, Revisio shall écrire dans `course.json` documents, diapos et chapitres.
- **E01-REQ-08 — Identifiants:** Revisio shall attribuer les identifiants de cours, chapitre et diapo selon AD-15.
- **E01-REQ-08 — Relecture:** WHEN `course.json` existe et rien ne change, Revisio shall ne pas rappeler Claude.
- **E01-REQ-08 — Contrôle avant coût:** WHERE `--split-only` est donné, `generate` shall afficher les chapitres et leurs plages, puis s'arrêter.
- **E01-REQ-10 — Échec:** IF la détection échoue, THEN Revisio shall l'écrire dans `course.status.json` et garder le découpage précédent.
- **E01-REQ-25 — Tokens (OKR-2):** WHEN un appel finit, `ClaudeClient` shall enregistrer les champs d'AD-10 ; sans compte rapporté, zéro marqué `unknown`.

## Invariants & Boundaries

- Binding invariants: `INV-9`, `INV-11`
- Must not change: Aucun test ni la CI n'appelle le vrai Claude.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-06 | Cours synthétique d'un seul fichier à 3 chapitres, réponse enregistrée | 3 chapitres dans `course.json` | Test Vitest, faux `ClaudeClient` |
| E01-REQ-06 | Réponse avec une diapo hors chapitre, 3 fois | 2 réparations puis échec | Test négatif |
| E01-REQ-07 | `revisio.json` complet | Aucun appel à Claude | Test Vitest |
| E01-REQ-11 | Variables de clé API définies | Absentes de l'environnement du sous-processus | Test Vitest |
| E01-REQ-08 | Deux exécutions de suite | Un seul appel, identifiants identiques | Test Vitest |

Verify: `generate -- <cours test> --split-only` affiche un chapitre par livre.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-1, AD-10, AD-14, AD-15)

## Notes

- Risk: un mauvais découpage resterait figé et le client porte tous les appels. Contrôle en plus : un test local à la demande relance un appel court réel et vérifie `structured_output`, `usage` et le refus de lecture hors dossier.
- Assumption: la longueur de l'extrait envoyé à la détection est choisie à la construction.
- Ticket 1.4 : en cas d'échec du découpage, passer splitFailed à vrai dans le bilan de generate.ts (aujourd'hui toujours faux).
