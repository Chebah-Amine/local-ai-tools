---
type: epic
title: "Fiche par chapitre"
parent: "initiative-revisio-v1"
covers: ["E01", "CAP-1", "CAP-2", "CAP-3", "CAP-7"]
okrs: ["OKR-1", "OKR-2", "OKR-3", "OKR-5"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: false
risk: high
---

# Fiche par chapitre

## Description

L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune. L'épique porte le socle : format fixe, dépôt du cours, interface commune, mesure des tokens. Les trois autres épiques s'appuient sur ce socle et sur la fiche vérifiée.

## Outcome

L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens pour générer les supports d'un cours, hors schémas | ~60 000 (artefact complet, hors partiel blanc et exercices) | −30 % (≤ 42 000) | −40 % (≤ 36 000) | −50 % (≤ 30 000) | Méthode de comptage fixée à l'architecture (OQ-3). Score avec schémas relevé à part. Lu à chaque cours. | E01–E04 |
| OKR-3 | Sources exactes : Sur 15 affirmations tirées au hasard dans une fiche, celles dont la source citée dit bien ce qui est affirmé | Erreurs constatées (Henderson et Venkatraman) | 13/15 | 15/15 | 15/15 sur chaque fiche de chaque cours | Tirage et contrôle par l'utilisateur, à chaque fiche. | E01 |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E04 |

## Invariants

INV-1 à INV-12 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Done when

- Le cours de dynamique des systèmes donne une fiche par chapitre dans l'interface, regroupée sous son cours (INV-11, INV-12).
- Au moins 13 affirmations sur 15 tirées au hasard dans chaque fiche citent une source exacte (OKR-3).
- Un support échoué est marqué dans l'interface et notifié par Windows (INV-7, INV-10).
- `npm run tokens` affiche le score d'un cours, avec et sans schémas ; le score des supports livrés tient le seuil d'OKR-2.

## Boundaries

- Non-goal : Schémas (E02).
- Non-goal : QCM (E03).
- Non-goal : Cartes mémoire (E04).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E01
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-1 à AD-5, AD-7, AD-10 à AD-15)

## Notes

- Saved: porte le socle : format fixe, dépôt du cours, interface commune.
- Saved: détermination des chapitres et découpage stable (INV-11, INV-12).
- Saved: notification d'échec et marquage du support échoué (INV-7, INV-10).
