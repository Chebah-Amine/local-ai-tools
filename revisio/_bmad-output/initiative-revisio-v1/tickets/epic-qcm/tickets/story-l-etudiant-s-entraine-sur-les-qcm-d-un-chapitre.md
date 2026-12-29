---
id: 3
type: story
title: "L'étudiant s'entraîne sur les QCM d'un chapitre"
parent: "epic-qcm"
covers: ["E03-REQ-23", "E03-REQ-24", "E03-REQ-25", "E03-REQ-26", "E03-REQ-27", "E03-REQ-28", "E03-REQ-29", "E03-REQ-30", "E03-REQ-31", "E03-REQ-32"]
okrs: ["OKR-1", "OKR-5", "OKR-6"]
invariants: ["INV-2", "INV-3", "INV-4", "INV-5", "INV-10", "INV-12", "INV-13"]
context: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [2, "5.3"]
refined: true
hitl: false
risk: medium
---

# L'étudiant s'entraîne sur les QCM d'un chapitre

## Description

Depuis la fiche, l'étudiant répond aux questions une à une, lit aussitôt la correction et ses sources, puis son score, dans une interface écrite une fois.

## Requirements

- **E03-REQ-23 (OKR-5) — Écran:** L'interface shall afficher une question à la fois à l'adresse `#/<cours>/<chapitre>/qcm`, dans la couleur du chapitre.
- **E03-REQ-24 — Réponse immédiate:** WHEN l'étudiant choisit une réponse, l'interface shall montrer juste ou faux, la bonne réponse et l'explication, sans reprise possible.
- **E03-REQ-25 — Sources:** WHEN l'étudiant a répondu, l'interface shall afficher les sources des éléments cités par la question.
- **E03-REQ-26 — Correction:** WHERE une question cite une correction, l'interface shall afficher après la réponse la mention « Correction ».
- **E03-REQ-27 — Fin:** WHEN la dernière question est répondue, l'interface shall afficher le nombre de bonnes réponses et proposer de recommencer.
- **E03-REQ-28 — Réponses gardées:** L'interface shall garder les réponses dans `localStorage` et les ignorer quand les QCM ont changé.
- **E03-REQ-29 — Périmé:** IF la fiche affichée diffère de celle des QCM, THEN l'interface shall n'en afficher aucun.
- **E03-REQ-30 — Accès:** L'interface shall afficher l'état des QCM sur chaque chapitre et mener aux QCM lisibles depuis la fiche.
- **E03-REQ-31 — Clavier et lecteurs:** L'interface shall permettre de répondre et d'avancer au clavier, avec un verdict annoncé et jamais porté par la couleur seule.
- **E03-REQ-32 (OKR-6) — Écrans:** L'écran des QCM shall suivre `DESIGN.md`, qui le décrit, en clair, en sombre et à 390 px, sans débordement.

## Invariants & Boundaries

- Binding invariants: `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-10`, `INV-12`, `INV-13`
- Must not change: Format des QCM et génération ; aucune couleur, police ni durée hors de `design.ts`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-23 | Adresse `…/qcm` ; chapitre sans QCM | Question 1 ; message et retour à la fiche, sans erreur console | Playwright |
| E03-REQ-24, 25, 26 | Mauvais choix sur une question citant une correction | Faux et juste marqués, explication, sources, « Correction » ; choix verrouillés | Playwright |
| E03-REQ-27, 28 | Dernière réponse, rechargement, recommencer ; `quiz.json` changé | Score ; réponses retrouvées ; remises à zéro | Playwright, Vitest |
| E03-REQ-29 | `quiz.json` d'une autre fiche | Aucune question, état « à générer » | Vitest |
| E03-REQ-30 | `ready`, `failed`, `update-failed`, absent | État sur la tuile ; lien depuis la fiche seulement si lisible | Vitest, Playwright |
| E03-REQ-31 | Parcours au clavier seul : Tab, Entrée, Espace, question suivante, recommencer | Focus visible et placé sur le verdict puis la question suivante ; verdict en texte et annoncé | Playwright |
| E03-REQ-32 | Clair, sombre, 390 px, énoncé et choix aux bornes | Aucun débordement horizontal ; section QCM dans `DESIGN.md` | Playwright, relecture |

Verify: Sur le cours synthétique, au clavier, en clair puis en sombre et à 390 px : répondre à toutes les questions, voir les sources et le score, recharger et retrouver ses réponses.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-qcm/epic-qcm.md, section Requirements
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-4, AD-6, AD-11, AD-16)

## Notes

- La fiche mène aux QCM par le rail (l'en-tête en écran étroit) et par la carte de fin de chapitre ; la tuile reste un lien vers la fiche.
- Les données du parcours sont le `quiz.json` qu'écrit l'étape `quiz` sur un faux Claude, et un test vérifie leur égalité (constat D8 de la rétrospective E02).
- Après un changement d'adresse, les assertions Playwright réessaient (action A5 d'E05, à consigner dans `AGENTS.md`).
- Faire relire l'accessibilité au niveau de la story (action A4 d'E05).
