---
title: "Revisio"
template: brief
label: "Product Brief"
version: 1.5.0
status: final
created: "2026-12-20"
updated: "2026-12-27"
sources:
  - "Besoins exprimés par l'utilisateur"
  - "Mesures de tokens du 2026-12-26 sur le cours test, détaillées dans le PRD v1.7.0"
  - "Fiche détaillée — Urbanisation des SI (https://claude.ai/artifact/7R6tmpVonmEgttR7ppuFqq)"
  - "Partiel blanc · Architecture technique et infrastructure (https://claude.ai/artifact/6zMcX9iS1KKKF5RJpb29rT)"
  - "Révisions Archi Tech, app HTML (https://claude.ai/artifact/8Xc9wbTLnsHsrVNo8ZJvhY)"
---

# Revisio

## Executive summary

Revisio produit les supports de révision d'un étudiant de master à partir de ses cours : il dépose un cours (PDF, diapos, notes) et obtient fiches, schémas, QCM et cartes mémoire, toujours dans le même format. Aujourd'hui, il demande à Claude une application complète par cours, à partir de ses fiches : 103 465 tokens de sortie mesurés sur le cours test, et un format qui change d'une génération à l'autre.

L'idée : écrire l'interface une seule fois et ne demander à Claude, pour chaque cours, que le contenu, dans un format de données fixe. Le contenu reste fidèle au cours : chaque élément cite sa source, et les compléments et corrections sont séparés. Les schémas sont la priorité : ils montrent ce que le chapitre cherche à faire comprendre, pas des mots reliés par des flèches.

La v1 livre, dans cet ordre, une fiche par chapitre, le design de l'interface, des schémas travaillés, des QCM et des cartes mémoire, testés sur le cours de dynamique des systèmes. Elle réussit si un nouveau cours passe sans toucher à l'interface et si ses QCM et ses cartes coûtent 30 à 50 % de tokens de moins. Les exercices sur mesure, la correction en direct par Claude, les TD et le partiel blanc viennent ensuite.

## Problem

Aujourd'hui, pour chaque cours de master, l'étudiant demande à Claude des artefacts séparés : fiches détaillées, partiel blanc corrigé, puis une application complète (cartes mémoire, QCM, exercices, schémas) à partir des fiches. Deux coûts :

- **Tokens** : l'interface (HTML, CSS, logique des quiz et des cartes) est réécrite à chaque cours. L'app « Révisions Archi Tech » fait 1 800 lignes, dont un design system complet.
- **Format instable** : la structure, le style et les types d'exercices varient d'une génération à l'autre.

Ce que montrent les trois exemples existants :

- La qualité de fond est déjà là : sources citées par paragraphe (« diapo 17 », « notes de la diapo 19 »), compléments signalés, corrections du cours argumentées, pièges, auto-test corrigé.
- Les schémas restent le point faible : le schéma de disponibilité du partiel blanc est de l'ASCII dans un bloc de code.
- Le contenu généré contient des erreurs : la fiche note qu'une première fiche de synthèse donnait un ancrage inexact pour trois des quatre modes de Henderson et Venkatraman. Il faut donc une vérification, pas seulement une génération.

## Solution

L'étudiant dépose un cours (PDF, diapos, notes) et obtient tous les supports dans un format constant. L'interface est écrite une seule fois. Pour chaque cours, Claude ne produit que du contenu, dans un format de données fixe.

Règles de contenu, non négociables :

- Ne rien inventer : chaque élément vient du cours.
- Citer la source de chaque élément : numéro de diapo, notes de la diapo, notes de l'étudiant.
- Signaler à part les compléments hors cours (« Complément »).
- Quand le cours se trompe, garder son énoncé et ajouter une « Correction » argumentée.

Contrainte d'usage : Claude est appelé sur l'abonnement de l'étudiant, sans clé API.

Ce qui est factorisé et ce qui ne l'est pas :

- **Écrit une fois** : l'interface de chaque type de support et d'exercice (fiche, cartes mémoire, QCM, questions à réponse libre, schémas courants).
- **Produit par cours** : le contenu, dans le format fixe.
- **Généré pour le cours quand il le faut** : les exercices propres à une matière. Les matières sont trop différentes pour une bibliothèque commune d'exercices. Ces exercices réutilisent l'interface de leur type quand un type existe (réponse libre, par exemple).

Claude reste dans la boucle pendant la révision, pas seulement à la génération. Exemple : en dynamique des systèmes, l'étudiant modélise un schéma, puis Claude le corrige.

Le brief ne tranche pas la piste technique. Il pose les critères ; le choix revient à l'étape d'architecture.

Deux pistes techniques à départager :

| | (a) Artefact claude.ai + `sample` | (b) Génération depuis Claude Code |
|---|---|---|
| Appel de Claude | Capacité `sample`, sur l'abonnement | Session Claude Code, sur l'abonnement |
| Installation | App Windows depuis l'artefact | Poste de l'étudiant |
| Vérification des schémas | Limitée | Claude peut rendre et contrôler ses schémas |
| Limites connues | Extraction des PDF, longueur des réponses, quotas | À préciser |
| Affichage | Même interface | Même interface |
| Correction par Claude pendant la révision | Native (`sample` depuis l'interface) | À prévoir : l'interface seule n'appelle pas Claude |

Critères de décision :

- **Qualité et vérification des schémas** : priorité forte.
- **Cours longs** : extraction des PDF, longueur des réponses.
- **Quotas** de l'abonnement.
- **Correction en direct** d'un exercice ou d'un schéma par Claude.
- **Installation et usage** au quotidien sous Windows.

Une piste mixte est envisageable : génération depuis Claude Code, correction en direct via `sample` dans l'interface.

## What makes it different

L'alternative réelle est le statu quo : redemander à Claude une application complète à chaque cours. Revisio garde la qualité de fond de ce statu quo et en retire l'interface réécrite à chaque cours et l'instabilité.

- **Fidèle au cours, vérifiable** : chaque élément porte sa source ; compléments et corrections sont séparés. [ASSUMPTION: les outils génériques de fiches et de quiz par IA ne tiennent pas ce niveau de traçabilité ; non vérifié par une recherche.]
- **Format constant** : on révise chaque cours dans la même interface.
- **Des schémas qui expliquent** : ils montrent le processus et l'idée du chapitre, avec ses exemples, pas un réseau de mots reliés par des flèches.
- **Taillé pour un seul étudiant** : ses cours, ses notes, son abonnement.

## Who it serves

Un seul utilisateur : l'étudiant de master qui construit Revisio, pour ses propres cours. Aucun partage n'est prévu. Ses matières vont du qualitatif (urbanisation des SI) au calcul (disponibilité, adressage IP) et à la modélisation (dynamique des systèmes).

## Success criteria

- **SC-1 — Interface intacte** : un nouveau cours donne tous ses supports sans retoucher l'interface.
- **SC-2 — Moins de tokens** : générer les QCM et les cartes d'un cours, à partir de ses fiches, coûte 30 à 50 % de tokens de moins qu'aujourd'hui. Référence : environ 56 500 tokens de sortie, la part comparable (interface, cartes et QCM) des 103 465 mesurés pour l'application du cours test. Les fiches, la détection des chapitres et les schémas sont relevés à part, hors objectif : un cours complet, fiches comprises, coûte plus que l'application seule. Calcul et seuils : [PRD](../prd-revisio-v1/prd-revisio-v1.md#référence-de-tokens-okr-2).
- **SC-3 — Zéro affirmation sans source** : sur 15 affirmations tirées au hasard dans chaque fiche, toutes citent leur source.
- **SC-4 — Schémas qui suffisent** : on révise un chapitre avec ses schémas sans rouvrir les diapos. Chaque schéma montre ce que le chapitre cherche à faire comprendre (un processus, un mécanisme, un exemple du cours), pas des concepts reliés par des flèches. Contre-exemple : le schéma de disponibilité en ASCII du partiel blanc.
- **SC-5 — Un chapitre sans Claude en direct** : réviser un chapitre entier uniquement avec Revisio. Le partiel complet sera le critère de la version avec exercices.

## Scope

Cours test de la v1 : dynamique des systèmes. Tous ses chapitres sont déjà disponibles et seront déposés d'un coup dans `cours/`. En usage courant, chaque cours sera déposé au fil du semestre, dès réception.

V1, par ordre de priorité :

1. **Fiche détaillée par chapitre** : un cours complet en plusieurs chapitres donne une fiche par chapitre.
2. **Design de l'interface** : simple, beau et agréable à relire, appliqué aux écrans de la fiche, puis repris par les supports suivants.
3. **Schémas** travaillés, au niveau de SC-4.
4. **QCM**.
5. **Cartes mémoire**.

Hors v1, plus tard :

- Exercices générés pour le cours, avec leur interface par type (réponse libre, etc.).
- Correction en direct par Claude (modélisation, schéma fait par l'étudiant).
- Partiel blanc corrigé.
- Exploitation des TD et des études de cas : surtout pour créer des exercices similaires, aussi pour des questions qui les relient au cours.
- Partage avec d'autres étudiants.

## Vision

Tous les cours du master dans une même app de révision, avec des QCM et des cartes produits pour une fraction du coût d'aujourd'hui. À terme, Claude sert aussi de correcteur pendant la révision : il corrige un modèle, un schéma ou une réponse libre, toujours à partir du cours.

## Open questions

- Piste technique (a), (b) ou mixte : à trancher à l'étape d'architecture, sur les critères de la section Solution.
- Représentation des schémas dans le format fixe (Mermaid, SVG, description déclarative…) et manière de les vérifier : à trancher à l'étape d'architecture, avec le choix de piste.
- Coût des fiches faites hors de Revisio, pour comparer un cours entier : à mesurer par l'étudiant (OQ-7 du PRD).
- Traçabilité des outils concurrents (hypothèse de « Ce qui le distingue ») : à vérifier par une recherche seulement si Revisio sort de l'usage personnel.
