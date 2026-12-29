---
id: 1
type: story
title: "La commande generate écrit les cartes vérifiées d'un chapitre"
parent: "epic-cartes-memoire"
covers: ["E04-REQ-01", "E04-REQ-02", "E04-REQ-03", "E04-REQ-04", "E04-REQ-05", "E04-REQ-06", "E04-REQ-07", "E04-REQ-08", "E04-REQ-09", "E04-REQ-10", "E04-REQ-11", "E04-REQ-12", "E04-REQ-13", "E04-REQ-14", "E04-REQ-15", "E04-REQ-16", "E04-REQ-17", "E04-REQ-18", "E04-REQ-19", "E04-REQ-20", "E04-REQ-21", "E04-REQ-22", "E04-REQ-23"]
okrs: ["OKR-1", "OKR-2"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: ["3.2", "1.9"]
refined: true
hitl: false
risk: high
---

# La commande generate écrit les cartes vérifiées d'un chapitre

## Description

`generate` produit, à partir de chaque fiche vérifiée, des cartes contrôlées puis relues, à faible coût en tokens, et `npm run tokens` les juge avec les QCM.

## Requirements

- **E04-REQ-01 — Carte:** Chaque carte shall porter un recto, un verso et des identifiants d'éléments.
- **E04-REQ-02 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les cartes de chaque chapitre dont la fiche est `ready`.
- **E04-REQ-03 — Cartes seules:** WHEN `--support cards` est donné, Revisio shall générer les seules cartes, sans appel pour un autre support.
- **E04-REQ-04 (OKR-2) — Entrée:** L'étape `cards` et sa relecture shall envoyer à Claude la seule fiche vérifiée, depuis un dossier de travail vide.
- **E04-REQ-05 (OKR-2) — Volume:** Revisio shall retenir au plus `maxCards` cartes par chapitre, 36 par défaut.
- **E04-REQ-06 — Citations:** IF une carte cite un identifiant absent ou un complément, THEN Revisio shall la traiter comme en défaut.
- **E04-REQ-07 — Bornes:** IF un recto dépasse 200 caractères ou un verso 300, THEN Revisio shall traiter la carte comme en défaut.
- **E04-REQ-08 — Doublons:** IF deux cartes ont le même recto, casse et espaces ignorés, THEN Revisio shall traiter la seconde comme en défaut.
- **E04-REQ-09 — Relecture:** Un appel neuf shall vérifier les cartes contre la fiche et ne rendre que les défauts.
- **E04-REQ-10 — Réparation:** WHEN une carte est en défaut, Revisio shall faire réécrire les seules cartes en défaut, `maxRepairs` fois au plus.
- **E04-REQ-11 — Retrait:** IF une carte reste en défaut, THEN Revisio shall la retirer et noter le nombre de retraits.
- **E04-REQ-12 — Aucune carte:** IF aucune carte ne reste, THEN Revisio shall marquer le support `failed` et garder les cartes précédentes.
- **E04-REQ-13 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E04-REQ-14 — Échec signalé:** IF des cartes échouent, THEN Revisio shall les compter dans la notification de l'exécution.
- **E04-REQ-15 — Qualité:** La consigne des cartes shall porter les règles de qualité listées dans les notes de la story 1.
- **E04-REQ-16 (OKR-2) — Modèles:** La configuration shall rédiger les cartes avec `sonnet` et les relire avec `opus`, en effort `medium`.
- **E04-REQ-17 — Code commun:** La génération shall partager entre QCM et cartes le cycle d'un support, sans copie.
- **E04-REQ-18 (OKR-2) — Supports intacts:** Revisio shall laisser inchangés les consignes, formats et empreintes des fiches, schémas et QCM.
- **E04-REQ-19 (OKR-2) — Comptes:** `npm run tokens` shall afficher les tokens des cartes et leur nombre face à la référence de 142.
- **E04-REQ-20 — Fraîcheur:** IF des cartes viennent d'une autre version de la fiche, THEN `npm run tokens` shall les compter comme manquantes.
- **E04-REQ-21 — Compléments seuls:** IF une fiche prête n'a que des Compléments, THEN `npm run tokens` shall exclure ce chapitre des manquants et des seuils.
- **E04-REQ-22 — Architecture:** L'architecture shall nommer le modèle de rédaction et de relecture des QCM et des cartes.
- **E04-REQ-23 — Travail reporté:** `deferred-work.md` shall lister les constats encore ouverts des revues E02 et E03.

## Invariants & Boundaries

- Binding invariants: `INV-1`, `INV-2`, `INV-3`, `INV-4`, `INV-5`, `INV-6`, `INV-7`, `INV-8`, `INV-9`, `INV-10`, `INV-11`
- Must not change: Aucune fiche, aucun schéma ni aucun QCM régénéré ; aucun appel réel à Claude dans les tests.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-02, 03 | `generate` sans `--support` ; `--support cards` ; chapitre sans fiche `ready` | Cartes après les QCM ; cartes seules ; chapitre ignoré et nommé | Vitest, faux Claude |
| E04-REQ-01, 04 | Fiche citant des diapos | Entrée sans image, texte de diapo ni source ; dossier vide ; `cards.json` avec l'empreinte de sa fiche | Vitest |
| E04-REQ-05 | 40 cartes reçues | 36 retenues, sans réparation | Vitest |
| E04-REQ-06, 07, 08 | Identifiant inconnu ; complément cité ; recto de 201 caractères ; verso vide ; rectos en double | Seules les cartes fautives partent en réparation | Vitest |
| E04-REQ-09, 10, 11, 12 | Relecture signalant une carte toujours fausse ; toutes fausses | Carte retirée, `removals` = 1 ; `failed`, ancien `cards.json` intact | Vitest |
| E04-REQ-13, 14 | Relance ; `--force` ; fiche modifiée ; Claude en échec | Ignoré ; régénéré ; régénéré ; une notification | Vitest |
| E04-REQ-15, 16 | Consigne et `revisio.config.json` | Règles présentes ; `sonnet` et `opus` | Relecture, Vitest |
| E04-REQ-17, 18 | Empreintes des fiches, schémas et QCM | Figées par un test ; diff vide sur leurs consignes et formats | Vitest, `git diff` |
| E04-REQ-19, 20, 21 | `content/` synthétique : cartes à jour, cartes périmées, fiche de Compléments seuls | Nombre face à 142 ; « supports manquants » ; chapitre hors des manquants et des seuils | Vitest |
| E04-REQ-22, 23 | Documents | Modèle par étape dans l'architecture ; constats ouverts listés, sans contenu de cours | Relecture |

Verify: Sur le cours synthétique avec un faux Claude, `npm run generate -- <cours> --support cards` écrit `cards.json` et son état sans autre appel, puis `npm run tokens` affiche les cartes dans le score.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-cartes-memoire/epic-cartes-memoire.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-5, AD-6, AD-7, AD-10, AD-11, AD-12)

## Notes

- Règles de qualité de la consigne, sur le modèle de `prompts/quiz.md` : une seule notion par carte ; recto = question ou terme précis, compréhensible seul, qui ne donne pas la réponse ; verso court qui répond sans recopier la fiche ; comprendre et distinguer avant réciter ; ni doublon ni remplissage ; rien d'inventé ; relecture de chaque carte avant de répondre.
- La consigne couvre les notions importantes de la fiche, sans dépasser `maxCards` et sans écrire ce nombre en dur.
- Tokens : une rédaction et une relecture par chapitre ; une carte ne porte ni explication ni source (AD-6) ; la relecture ne rend que les défauts.
- Budget : 39 500 moins le score des QCM. Repère : environ 5 000 tokens de cartes par chapitre au plus.
- `cards.json` porte `formatVersion` et l'empreinte de sa fiche ; les retraits vont dans `cards.status.json`. `maxCards` et les étapes `cards` et `cardsReview` vont dans `revisio.config.json`.
- Figer l'empreinte des QCM dans un test avant de partager le code.
- Travail reporté (action A3 de la rétrospective E03) : sources `.autopilot/review-E02.md` et `.autopilot/review-E03.md`, hors git ; vérifier que chaque constat est encore vrai.
- Architecture (action A2) : ligne « Modèle et effort, par étape ».
- Contrôle au-delà des critères : aucun `quiz.json`, `diagrams.json` ni `notes.json` existant n'est réécrit.
