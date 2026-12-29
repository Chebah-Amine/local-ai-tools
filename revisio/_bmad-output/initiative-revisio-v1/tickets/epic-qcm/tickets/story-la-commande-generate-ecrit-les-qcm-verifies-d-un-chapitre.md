---
id: 2
type: story
title: "La commande generate écrit les QCM vérifiés d'un chapitre"
parent: "epic-qcm"
covers: ["E03-REQ-08", "E03-REQ-09", "E03-REQ-10", "E03-REQ-11", "E03-REQ-12", "E03-REQ-13", "E03-REQ-14", "E03-REQ-15", "E03-REQ-16", "E03-REQ-17", "E03-REQ-18", "E03-REQ-19", "E03-REQ-20", "E03-REQ-21", "E03-REQ-22"]
okrs: ["OKR-1", "OKR-2"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [1, "1.9"]
refined: true
hitl: false
risk: high
---

# La commande generate écrit les QCM vérifiés d'un chapitre

## Description

`generate` produit, à partir de chaque fiche vérifiée, des questions contrôlées par le code puis relues, à faible coût en tokens et sans toucher aux fiches ni aux schémas.

## Requirements

- **E03-REQ-08 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les QCM de chaque chapitre dont la fiche est `ready`.
- **E03-REQ-09 — QCM seuls:** WHEN `--support quiz` est donné, Revisio shall générer les seuls QCM, sans appel pour les fiches ni les schémas.
- **E03-REQ-10 (OKR-2) — Entrée:** L'étape `quiz` et sa relecture shall envoyer à Claude la seule fiche vérifiée, sans image ni texte de diapo.
- **E03-REQ-11 — Question:** Chaque question shall porter un énoncé, 4 choix distincts, une seule bonne réponse, une explication et des identifiants d'éléments.
- **E03-REQ-12 (OKR-2) — Volume:** Revisio shall retenir au plus `maxQuestions` questions par chapitre, 18 par défaut.
- **E03-REQ-13 — Citations:** IF une question cite un identifiant absent ou un complément, THEN Revisio shall la traiter comme en défaut.
- **E03-REQ-14 — Bornes:** IF un énoncé ou une explication dépasse 300 caractères, ou un choix 150, THEN Revisio shall traiter la question comme en défaut.
- **E03-REQ-15 — Ordre des choix:** Revisio shall ordonner les choix par le code, sans que l'explication désigne un choix par sa lettre ou son rang.
- **E03-REQ-16 — Relecture:** Un appel neuf shall vérifier questions et réponses contre la fiche et ne rendre que les défauts.
- **E03-REQ-17 — Réparation:** WHEN une question est en défaut, Revisio shall faire réécrire les seules questions en défaut, `maxRepairs` fois au plus.
- **E03-REQ-18 — Retrait:** IF une question reste en défaut, THEN Revisio shall la retirer et noter le nombre de retraits.
- **E03-REQ-19 — Aucune question:** IF aucune question ne reste, THEN Revisio shall marquer le support `failed` et garder les QCM précédents.
- **E03-REQ-20 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E03-REQ-21 — Échec signalé:** IF des QCM échouent, THEN Revisio shall les compter dans la notification de l'exécution.
- **E03-REQ-22 (OKR-2) — Comptes:** `npm run tokens` shall afficher les tokens des appels `quiz` et le nombre de questions face à la référence de 74.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-6`, `INV-7`, `INV-8`, `INV-9`, `INV-10`, `INV-11`
- Must not change: Aucune fiche ni aucun schéma régénéré ; aucun appel réel à Claude dans les tests.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-08, 09 | `generate` sans `--support` ; `--support quiz` ; `--support notes` ; chapitre sans fiche `ready` | QCM après les schémas ; QCM seuls ; aucun appel QCM ; chapitre ignoré et nommé | Vitest, faux Claude |
| E03-REQ-10 | Fiche citant des diapos | Entrée sans image, texte de diapo ni citation ; dossier de travail vide | Vitest |
| E03-REQ-11, 14 | 3 choix, choix en double, réponse hors choix, énoncé de 301 caractères | Seule la question fautive part en réparation | Vitest |
| E03-REQ-12 | 20 questions reçues | 18 retenues, sans réparation | Vitest |
| E03-REQ-13 | Identifiant inconnu ; complément cité | Question en défaut | Vitest |
| E03-REQ-15 | Bonne réponse toujours en premier, deux exécutions | Positions variées, identiques d'une exécution à l'autre, bonne réponse conservée | Vitest |
| E03-REQ-16, 17, 18 | Relecture signalant 1 question, toujours fausse après 2 réparations | Au plus 6 appels ; question retirée ; `removals` = 1 | Vitest |
| E03-REQ-19 | Toutes en défaut, avec une version précédente | `failed`, ancien `quiz.json` intact | Vitest |
| E03-REQ-20 | Relance ; `--force` ; fiche modifiée | Ignoré ; régénéré ; régénéré | Vitest |
| E03-REQ-21 | Claude en échec ; Claude indisponible | Une notification comptant le support ; aucun autre appel après l'indisponibilité | Vitest |
| E03-REQ-22 | `npm run tokens` après génération | Appels sous `quiz` ; « questions : N (référence 74) » | Vitest |

Verify: Sur le cours synthétique avec un faux Claude, `npm run generate -- <cours> --support quiz` écrit `quiz.json` et son état, sans appel de fiche ni de schéma.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-qcm/epic-qcm.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-5, AD-6, AD-7, AD-10, AD-11, AD-12)

## Notes

- Effet sur les tokens : une rédaction et une relecture par chapitre, sans image ; la relecture ne rend que les défauts. La consigne demande de 12 à 18 questions, moins si la fiche est courte, et une explication d'une phrase.
- Forme d'une question : énoncé, choix, rang de la bonne réponse, explication, identifiants. Aucune source recopiée : l'interface les déduit (AD-6).
- `quiz.json` porte `formatVersion`, l'empreinte du contenu de sa fiche (comme `diagrams.json`) et les retraits sont dans `quiz.status.json`.
- `maxQuestions` et les étapes `quiz` et `quizReview` (`opus`, effort `medium`) vont dans `revisio.config.json`.
- Contrôle au-delà des critères : les diff des consignes et formats des fiches et des schémas sont vides.
