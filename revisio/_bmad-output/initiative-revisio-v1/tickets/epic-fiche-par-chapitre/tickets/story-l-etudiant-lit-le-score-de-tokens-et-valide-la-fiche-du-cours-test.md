---
id: 12
type: story
title: "L'étudiant lit le score de tokens et valide la fiche du cours test"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-26", "E01-REQ-27"]
okrs: ["OKR-1", "OKR-2", "OKR-3", "OKR-5"]
invariants: ["INV-2", "INV-12"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [11]
refined: true
hitl: true
risk: high
---

# L'étudiant lit le score de tokens et valide la fiche du cours test

## Description

`npm run tokens` donne le score du cours, et le cours de dynamique des systèmes passe le contrôle des sources. L'étudiant génère ce cours, tire 15 affirmations par fiche et les vérifie.

## Requirements

- **E01-REQ-26 — Score (OKR-2):** WHEN `npm run tokens -- <course-slug>` tourne, Revisio shall afficher le score avec et sans schémas.
- **E01-REQ-26 — Calcul:** Revisio shall calculer le score selon AD-10, détection des chapitres comprise.
- **E01-REQ-26 — Entrée:** Revisio shall afficher les tokens d'entrée à côté du score, hors objectif.
- **E01-REQ-26 — Incomplet:** IF un support manque ou un compte est `unknown`, THEN la commande shall le signaler.
- **E01-REQ-27 — Empreinte (OKR-1):** `generate` shall noter l'empreinte git de `src/ui` et `src/format` au début et à la fin.
- **E01-REQ-27 — Verdict:** WHEN les deux empreintes diffèrent, `npm run tokens` shall signaler que l'interface a changé.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-12`
- Must not change: Les fichiers de `content/` : la commande `tokens` ne fait que lire.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-26 | États synthétiques avec réparations et échecs | Scores exacts attendus | Test Vitest |
| E01-REQ-26 | Compte `unknown` | Signalé | Test négatif |
| E01-REQ-27 | Empreintes différentes | Changement signalé | Test Vitest |
| E01-REQ-26 | Cours test réel (étudiant) | Score ≤ 42 000 hors schémas ; 13/15 sources exactes par fiche ; notification vue lors d'un échec | Manuel |

Verify: L'étudiant génère le cours test, lit le score et contrôle 15 affirmations par fiche.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-10)

## Notes

- Risk: c'est la preuve du `Done when` de l'épique. Contrôle en plus : comparer le score aux `usage` des journaux.
- Decision: (2026-12-22) Si 13/15 est tenu, garder le modèle et l'effort les moins coûteux qui le tiennent.
- Ticket 1.6 : le score compte la détection à partir de course.status.json fullSplitStart (index dans calls, 0 si absent).
- Ticket 1.6 : les appels d'un --resplit échoué puis relancé précèdent fullSplitStart ; AD-10 compte les échecs, à trancher dans le score.
- Ticket 1.7 : un chapitre réel de 20 diapos a coûté 14 671 tokens de sortie (dont 732 de réflexion), au-dessus des 9 000 par chapitre d'AD-10 ; OKR-2 à surveiller.
- Avec la relecture (1.8), un chapitre réel de 20 diapos coûte environ 17 700 tokens de sortie (rédaction 15 500, relecture 2 200), hors réparation.
- Ticket 1.9 : notes.status.json ne garde que les appels depuis la dernière version ready. Après une régénération en échec, les tokens de la fiche encore affichée n'y sont plus : en tenir compte dans le score.
