---
id: 9
type: story
title: "Une génération relancée ne refait que ce qui manque"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-18", "E01-REQ-19", "E01-REQ-20", "E01-REQ-12", "E01-REQ-25"]
okrs: ["OKR-2"]
invariants: ["INV-7", "INV-10"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [8]
refined: true
hitl: false
risk: medium
---

# Une génération relancée ne refait que ce qui manque

## Description

L'étudiant relance `generate` après un échec ou un quota atteint sans repayer les fiches valides ni perdre une version.

## Requirements

- **E01-REQ-19 — Empreinte:** L'empreinte d'un support shall couvrir les entrées listées par AD-11, et elles seules.
- **E01-REQ-19 — Ignorer:** WHILE l'empreinte d'un support `ready` est inchangée, `generate` shall l'ignorer.
- **E01-REQ-19 — Options:** WHERE `--chapter`, `--support` ou `--force` est donné, `generate` shall limiter ou forcer en conséquence.
- **E01-REQ-18 — Version gardée:** IF une régénération échoue, THEN Revisio shall garder la dernière fiche valide et noter l'échec.
- **E01-REQ-25 — Cumul (OKR-2):** Revisio shall cumuler les tokens d'un support depuis sa version `ready` précédente, échecs compris.
- **E01-REQ-12 — Quota:** IF Claude est indisponible ou le quota atteint, THEN `generate` shall s'arrêter et notifier.
- **E01-REQ-18 — Échec isolé:** IF la fiche d'un chapitre échoue, THEN `generate` shall continuer les autres chapitres.
- **E01-REQ-19 — Parallèle:** `generate` shall limiter les appels simultanés à la valeur de `revisio.config.json`.
- **E01-REQ-20 — Verrou:** IF une exécution vise un cours verrouillé, THEN `generate` shall la refuser.

## Invariants & Boundaries

- Binding invariants: `INV-7`, `INV-10`
- Must not change: Le découpage, que `--force` ne refait jamais.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-19 | Deux exécutions de suite | Aucun appel à la seconde | Test Vitest, faux `ClaudeClient` |
| E01-REQ-18 | `--force` avec réponse en échec | Ancienne fiche présente, état `failed` | Test négatif |
| E01-REQ-12 | Quota au deuxième chapitre, puis relance | Une notification ; seul le reste est généré | Test Vitest |
| E01-REQ-20 | Deux exécutions simultanées | La seconde sort en erreur | Test négatif |

Verify: Interrompre une génération synthétique puis la relancer termine les chapitres manquants sans repayer les autres.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-10, AD-11, AD-12)

## Notes

- Assumption: un verrou laissé par un processus mort est ignoré.
- Ticket 1.4 : compter failedSupports dans le bilan de generate.ts et notifier aussi une exécution non interrompue qui compte un échec ; le texte dit aujourd'hui « Exécution interrompue ».
- Ticket 1.7 : steps/notes.ts traite les chapitres un par un, s'arrête au premier échec (failedSupports = 1) et régénère tout ; l'état n'a pas encore d'empreinte.
