---
id: 1
type: story
title: "Le score de tokens suit l'objectif, et les supports partagent leur code"
parent: "epic-qcm"
covers: ["E03-REQ-01", "E03-REQ-02", "E03-REQ-03", "E03-REQ-04", "E03-REQ-05", "E03-REQ-06", "E03-REQ-07"]
okrs: ["OKR-2"]
invariants: ["INV-5", "INV-7", "INV-9", "INV-10"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md", "_bmad-output/initiative-revisio-v1/tickets/epic-schemas-travailles/epic-schemas-travailles-retrospective.md"]
after: ["2.3"]
refined: true
hitl: false
risk: medium
---

# Le score de tokens suit l'objectif, et les supports partagent leur code

## Description

`npm run tokens` juge les QCM et les cartes seuls, selon AD-10, et la génération réunit le code que les QCM reprendront, sans changer ce que produisent fiches et schémas.

## Requirements

- **E03-REQ-01 (OKR-2) — Score:** `npm run tokens` shall compter dans le score les seuls tokens de sortie des QCM et des cartes des chapitres actuels.
- **E03-REQ-02 (OKR-2) — Seuils:** `npm run tokens` shall comparer le score, pour n chapitres, à 39 500, 34 000 et 28 000, multipliés par n / 4.
- **E03-REQ-03 — Relevés à part:** `npm run tokens` shall afficher la détection, les fiches, les schémas et les tokens d'entrée hors du score.
- **E03-REQ-04 — Sans verdict:** IF des QCM ou des cartes manquent, ou un de leurs appels est sans compte, THEN `npm run tokens` shall n'annoncer aucun verdict.
- **E03-REQ-05 — Code commun:** La génération shall partager entre les supports la tenue des états, la file de travail et la boucle contrôle, relecture, réparation.
- **E03-REQ-06 — Fiches et schémas intacts:** Revisio shall laisser inchangés les consignes, les formats et les empreintes des fiches et des schémas.
- **E03-REQ-07 — Exemple de la consigne:** L'exemple SVG de la consigne des schémas shall passer les contrôles du code, vérifié par un test.

## Invariants & Boundaries

- Binding invariants: `INV-5`, `INV-7`, `INV-9`, `INV-10`
- Must not change: `prompts/`, `src/format/notes.ts`, `diagrams.ts` et les empreintes : un changement ferait régénérer des supports déjà payés.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01, 03 | Fiches, schémas et détection comptés, QCM présents | Score = QCM et cartes ; le reste affiché à part | Vitest |
| E03-REQ-02 | 4 chapitres ; puis 2 | Seuils 39 500 / 34 000 / 28 000 ; puis la moitié ; meilleur palier atteint nommé, sinon « dépassé » | Vitest |
| E03-REQ-04 | Cartes absentes ; appel `quiz` `unknown` ; appel `notes` `unknown` | Sans verdict ; sans verdict ; le `notes` ne bloque pas | Vitest |
| E03-REQ-05 | Lecture du code | Une seule tenue des états, une file, une boucle ; `steps/diagrams.ts` sous 300 lignes | Relecture, `wc -l` |
| E03-REQ-06 | Empreintes d'une entrée synthétique, figées dans un test avant la mise en commun | Identiques après ; une fiche et des schémas `ready` sont ignorés à la relance | Vitest |
| E03-REQ-07 | Exemple SVG extrait de `prompts/diagrams.md` | Aucun défaut de `svgDefects` | Vitest |

Verify: Sur un `content/` synthétique, `npm run tokens` affiche fiches et schémas hors score et aucun verdict sans cartes ; les tests de fiches et de schémas passent.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-qcm/epic-qcm.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-7, AD-9, AD-10, AD-11)

## Notes

- Reprend les actions A2 et A4 de la rétrospective E02 (constats C1, C2, D9). `styles/sheet.css` reste tel quel.
- Écrire le test d'empreintes (E03-REQ-06) avant de toucher au code.
- Les tests existants de fiches, de schémas et de reprise ne sont pas modifiés ; ceux du score suivent AD-10.
