---
type: epic
title: "Cartes mémoire"
parent: "initiative-revisio-v1"
covers: ["E04", "CAP-2", "CAP-6"]
okrs: ["OKR-1", "OKR-2", "OKR-5"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: false
risk: low
---

# Cartes mémoire

## Description

L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois. S'appuie sur le socle et la fiche vérifiée d'E01.

## Outcome

L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens pour générer les supports d'un cours, hors schémas | ~60 000 (artefact complet, hors partiel blanc et exercices) | −30 % (≤ 42 000) | −40 % (≤ 36 000) | −50 % (≤ 30 000) | Méthode de comptage fixée à l'architecture (OQ-3). Score avec schémas relevé à part. Lu à chaque cours. | E01–E04 |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E04 |

## Invariants

INV-1 à INV-12 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Done when

- Un deuxième cours affiche ses cartes sans modifier l'interface (OKR-1, INV-5).
- Chaque carte affiche sa source (INV-2).
- Le score de tokens cumulé des supports livrés tient le seuil d'OKR-2.

## Boundaries

- Non-goal : Fiche, format commun et interface de navigation (E01).
- Non-goal : Schémas (E02).
- Non-goal : QCM (E03).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E04
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-7)
