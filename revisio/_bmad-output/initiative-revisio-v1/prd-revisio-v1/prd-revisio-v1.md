---
title: "Revisio v1"
template: prd
label: "Initiative PRD"
version: 1.6.0
status: final
created: "2026-12-20"
updated: "2026-12-22"
sources:
  - "../brief-revisio/brief-revisio.md (Product Brief v1.4.0, final)"
  - "Consignes de l'utilisateur, conversation du 2026-12-20"
  - "Réponse de l'utilisateur du 2026-12-22 sur le découpage en chapitres"
---

# Revisio v1

## Table of Contents

- [Problem and users](#problem-and-users) — problème, utilisateur unique, abonnement sans clé API
- [OKRs](#okrs) — OKR-1 à OKR-5, paliers, mesure
- [Scope and non-goals](#scope-and-non-goals) — v1 par priorité, vision, échéance février 2027
- [Invariants](#invariants) — INV-1 à INV-12, règles de contenu et de découpage
- [Shared nouns and seams](#shared-nouns-and-seams) — cours, chapitre, support, format fixe, Claude
- [Journeys](#journeys) — UJ-1 à UJ-3
- [Capabilities Matrix](#capabilities-matrix) — CAP-1 à CAP-7
- [Epic map](#epic-map) — E01 à E04, premier épique
- [Deferred decisions and risks](#deferred-decisions-and-risks) — OQ-1 à OQ-6, risques

## Problem and users

Lecteurs : l'étudiant qui construit Revisio, l'architecte et les agents de code qui le bâtissent. Source : [brief Revisio](../brief-revisio/brief-revisio.md).

**Problème.** Pour chaque cours de master, l'étudiant demande aujourd'hui à Claude un artefact complet : environ 60 000 tokens à chaque fois, interface réécrite (1 800 lignes pour « Révisions Archi Tech »), format qui change d'une génération à l'autre. La qualité de fond est déjà là (sources citées, compléments, corrections). Deux faiblesses restent : des schémas pauvres (ASCII dans un bloc de code) et des erreurs de contenu, qui exigent une vérification.

**Ce qu'est Revisio.** L'étudiant dépose un cours (PDF, diapos, notes) et obtient ses supports de révision dans un format constant. L'interface est écrite une fois ; pour chaque cours, Claude ne produit que le contenu, dans un format de données fixe. Claude est appelé sur l'abonnement de l'étudiant, sans clé API.

**Pour qui.** Un seul utilisateur : l'étudiant de master, pour ses propres cours. Ses matières vont du qualitatif (urbanisation des SI) au calcul (disponibilité, adressage IP) et à la modélisation (dynamique des systèmes). Non-utilisateurs : les autres étudiants (aucun partage en v1).

## OKRs

Paliers : **Passable** = le minimum pour déclarer la v1 utilisable ; **Bon** = la cible de la v1 ; **Excellent** = l'ambition à long terme, qui dit où le design doit laisser de la place. Valeurs validées par l'utilisateur, qui les tient pour indicatives : le vrai critère est que l'outil marche au quotidien et que les schémas soient convaincants, descriptifs et bien choisis.

**Objectif 1 — Réviser plusieurs cours dans une seule application, pour une fraction du coût actuel.**

| ID | Mesure | Aujourd'hui | Passable | Bon | Excellent | Comment et quand | Épiques |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Interface intacte** (SC-1) | Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| **OKR-2 — Moins de tokens** (SC-2) | Tokens pour générer les supports d'un cours, hors schémas | ~60 000 (artefact complet, hors partiel blanc et exercices) | −30 % (≤ 42 000) | −40 % (≤ 36 000) | −50 % (≤ 30 000) | Méthode de comptage fixée à l'architecture (OQ-3). Score avec schémas relevé à part. Lu à chaque cours. | E01–E04 |

**Objectif 2 — Un contenu assez fiable pour réviser sans rouvrir les diapos ni demander à Claude.**

| ID | Mesure | Aujourd'hui | Passable | Bon | Excellent | Comment et quand | Épiques |
|---|---|---|---|---|---|---|---|
| **OKR-3 — Sources exactes** (SC-3) | Sur 15 affirmations tirées au hasard dans une fiche, celles dont la source citée dit bien ce qui est affirmé | Erreurs constatées (Henderson et Venkatraman) | 13/15 | 15/15 | 15/15 sur chaque fiche de chaque cours | Tirage et contrôle par l'utilisateur, à chaque fiche. | E01 |
| **OKR-4 — Schémas suffisants** (SC-4) | Chapitres dont l'utilisateur juge les schémas suffisants (grille oui/non) | ASCII, insuffisant | 70 % | 90 % | 100 % | Jugement de l'utilisateur, à chaque chapitre. | E02 |
| **OKR-5 — Révision autonome** (SC-5) | Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E04 |

Contre-mesures :
- OKR-3 et OKR-4 gardent OKR-2 honnête : une baisse de tokens obtenue en appauvrissant le contenu ne compte pas.

## Scope and non-goals

**Fin de la v1** (décision de l'utilisateur) : générer tous les supports v1 pour plusieurs cours, et réviser avec l'application au quotidien. Échéance : examens début février 2027.

Dans la v1, par priorité :
1. Fiche détaillée par chapitre, avec le socle (format fixe, dépôt du cours, interface commune).
2. Schémas travaillés.
3. QCM.
4. Cartes mémoire.

Les quatre épiques sont livrés avant février 2027 : le développement est fait par un agent, pas en temps humain (décision de l'utilisateur).

Plus tard (vision) :
- Exercices générés pour le cours, avec leur interface par type.
- Correction en direct par Claude (modèle, schéma ou réponse libre de l'étudiant).
- Partiel blanc corrigé.
- Exploitation des TD et des études de cas.
- Partage avec d'autres étudiants.

## Invariants

Valent pour tous les supports (fiche, schéma, QCM, carte mémoire) et tous les épiques.

- **INV-1 — Rien d'inventé :** Revisio shall tirer chaque élément d'un support des sources du cours, sauf un élément marqué « Complément ».
- **INV-2 — Source citée :** Revisio shall associer à chaque élément sa source : numéro de diapo, notes de la diapo ou notes de l'étudiant.
- **INV-3 — Compléments à part :** Revisio shall afficher chaque « Complément » séparé du contenu du cours.
- **INV-4 — Corrections argumentées :** IF le cours contient une erreur ou une confusion, THEN Revisio shall garder l'énoncé du cours et ajouter une « Correction » avec sa raison.
- **INV-5 — Interface unique :** Revisio shall afficher les supports de chaque cours avec la même interface ; la génération d'un cours produit uniquement des données au format fixe.
- **INV-6 — Langue du cours :** Revisio shall écrire chaque support dans la langue de son cours : français par défaut, anglais pour un cours en anglais.
- **INV-7 — Échec signalé :** IF la génération d'un support échoue, THEN Revisio shall prévenir l'étudiant par une notification.
- **INV-8 — Sources hors du dépôt :** Revisio shall garder les sources des cours hors du dépôt git, qui est public.
- **INV-9 — Abonnement sans clé API :** Revisio shall appeler Claude par l'abonnement de l'étudiant, sans clé API.
- **INV-10 — Échec partiel visible :** IF un support d'un chapitre échoue, THEN Revisio shall afficher les supports générés du chapitre et marquer le support échoué.
- **INV-11 — Chapitres déterminés et stables :** Revisio shall déterminer les chapitres de chaque cours d'après les titres et le contexte, qu'un fichier contienne un chapitre, plusieurs chapitres ou tout le cours, et garder ce découpage d'une génération à l'autre.
- **INV-12 — Chapitres par cours :** Revisio shall regrouper tous les chapitres par cours dans l'interface.

## Shared nouns and seams

Le système qui tient chaque enregistrement est choisi à l'architecture ; les sources restent sur le poste de l'étudiant.

| Nom | Ce que c'est | États principaux |
|---|---|---|
| **Cours** | Une matière déposée par l'étudiant dans `cours/<course-slug>/` | déposé, généré, en révision |
| **Chapitre** | Une partie d'un cours, déterminée par Claude ; un fichier peut en contenir un, plusieurs, ou tout le cours. Unité de la fiche, des schémas et de la révision | — |
| **Source** | Ce que cite un élément : diapo, notes de la diapo, notes de l'étudiant | — |
| **Élément** | Une affirmation, une question ou une carte, avec sa source | du cours, Complément, Correction |
| **Support** | Fiche, schéma, QCM ou carte mémoire d'un chapitre | à générer, généré, échoué |
| **Format fixe** | Le contrat de données que produit la génération et que lit l'interface | versionné |
| **Génération** | Production des supports d'un cours par Claude | en cours, réussie, échouée |
| **Notification** | Message à l'étudiant sur l'issue d'une génération | — |

Coutures avec l'extérieur :

| Système | Ce qui passe | Qui tient l'autre côté |
|---|---|---|
| Claude, sur l'abonnement de l'étudiant | Sources du cours vers Claude, données au format fixe en retour | Anthropic (quotas, longueur des réponses) |
| Dossier `cours/` local | Sources déposées (PDF, diapos, notes) | L'étudiant |
| Dépôt git public | Code de l'interface et format fixe, jamais les sources | L'étudiant |

```mermaid
flowchart LR
  C[cours/ local] -->|sources| G[Génération]
  G <-->|abonnement| CL[Claude]
  G -->|données au format fixe| I[Interface Revisio]
  G -->|échec| N[Notification]
```

## Journeys

Personne : l'étudiant de master, seul utilisateur.

- **UJ-1 — Préparer un cours :** l'étudiant dépose un cours dans `cours/<course-slug>/`, en un ou plusieurs fichiers. Claude en détermine les chapitres (CAP-1, E01). La génération produit, par chapitre, la fiche (CAP-3, E01), les schémas (CAP-4, E02), les QCM (CAP-5, E03) et les cartes (CAP-6, E04). L'étudiant voit ce qui est prêt et ce qui a échoué, et reçoit une notification en cas d'échec (CAP-2, E01).
- **UJ-2 — Réviser un chapitre :** l'étudiant ouvre un cours, puis un de ses chapitres (CAP-2, E01), lit la fiche avec ses schémas (E01, E02), puis s'entraîne sur les QCM (E03) et les cartes (E04), sans Claude ni diapos.
- **UJ-3 — Ajouter un cours en cours de semestre :** un nouveau cours arrive ; l'étudiant le dépose et le cours apparaît dans la même interface, sans retouche du code (CAP-1, CAP-2).

```mermaid
flowchart LR
  D[Dépôt du cours] --> C[Détermination des chapitres]
  C --> G[Génération par chapitre]
  G --> F[Fiche]
  G --> S[Schémas]
  G --> Q[QCM]
  G --> K[Cartes]
  G -->|échec| N[Notification + support marqué échoué]
  F & S & Q & K --> R[Révision du chapitre dans l'interface]
```

## Capabilities Matrix

| ID | Capability | Owning Epics | OKRs Moved |
|---|---|---|---|
| CAP-1 | **Dépôt et lecture d'un cours** : sources (PDF, diapos, notes) lues, chapitres déterminés par Claude d'après les titres et le contexte | E01 | OKR-1, OKR-2 |
| CAP-2 | **Format fixe et interface commune** : navigation par cours, puis par chapitre, état des supports, notification d'échec | E01 (socle), E02–E04 (y ajoutent leur type) | OKR-1 |
| CAP-3 | **Fiche détaillée sourcée** | E01 | OKR-3, OKR-5 |
| CAP-4 | **Schémas travaillés et vérifiés** | E02 | OKR-4, OKR-5 |
| CAP-5 | **QCM sourcés** | E03 | OKR-5 |
| CAP-6 | **Cartes mémoire sourcées** | E04 | OKR-5 |
| CAP-7 | **Mesure des tokens par génération** : avec et sans schémas | E01 | OKR-2 |

## Epic map

Le socle reste dans E01 (décision de l'utilisateur). Ordre : E01, E02, E03, E04, tous avant février 2027.

### E01: Fiche par chapitre
CAP-1, CAP-2 (socle), CAP-3, CAP-7. L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune. Vérifiable : le cours de dynamique des systèmes donne une fiche par chapitre, et au moins 13 affirmations sur 15 tirées au hasard citent une source exacte (OKR-3, Passable). Fait bouger OKR-1, OKR-2, OKR-3, OKR-5. Ne dépend d'aucun épique.

Saved for this epic:
- Porte le socle : format fixe, dépôt du cours, interface commune.
- Détermination des chapitres et découpage stable (INV-11, INV-12).
- Notification d'échec et marquage du support échoué (INV-7, INV-10).

### E02: Schémas travaillés
CAP-4. Les fiches gagnent des schémas qui montrent le processus, le mécanisme ou l'exemple du chapitre, vérifiés avant affichage. Vérifiable : l'étudiant juge les schémas suffisants sur au moins 70 % des chapitres. Fait bouger OKR-4, OKR-5. A besoin du format fixe et de l'interface d'E01.

Saved for this epic:
- Contre-exemple : le schéma de disponibilité en ASCII du partiel blanc.
- Pas des concepts reliés par des flèches.

### E03: QCM
CAP-5. L'étudiant s'entraîne sur des QCM sourcés par chapitre, dans une interface QCM écrite une fois. Vérifiable : un deuxième cours affiche ses QCM sans modifier l'interface. Fait bouger OKR-5, OKR-1. A besoin du format fixe et de l'interface d'E01.

### E04: Cartes mémoire
CAP-6. L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois. Vérifiable : un deuxième cours affiche ses cartes sans modifier l'interface. Fait bouger OKR-5, OKR-1. A besoin du format fixe et de l'interface d'E01.

**Premier épique : E01.** Il porte le socle dont dépendent les trois autres, et la fiche est la priorité n°1 de la v1.

## Deferred decisions and risks

| ID | Décision ou question | Qui tranche | Quand |
|---|---|---|---|
| **OQ-1 — Piste technique** | (a) artefact claude.ai + `sample`, (b) génération depuis Claude Code, ou mixte. Critères : qualité et vérification des schémas (priorité forte), cours longs, quotas, correction en direct future, installation et usage sous Windows. | Architecte | Avant E01 |
| **OQ-2 — Représentation des schémas** | Mermaid, SVG, description déclarative… et manière de les vérifier. Le format fixe d'E01 doit laisser la place à ce choix. | Architecte | Avec OQ-1, au plus tard avant E02 |
| **OQ-3 — Comptage des tokens** | Comment compter les tokens d'une génération selon la piste retenue (OKR-2). | Architecte | Avant le premier cours test |
| **OQ-4 — Cours en anglais** | Supports gardés en anglais (choix pressenti, INV-6) ou traduits. | L'étudiant | Avant le premier cours en anglais |
| **OQ-5 — Langue dans `AGENTS.md`** | `AGENTS.md` impose le français pour le contenu généré ; à aligner sur INV-6. | L'étudiant | Après validation du PRD |
| **OQ-6 — Traçabilité des concurrents** | Vérifier l'hypothèse du brief sur les outils génériques. | L'étudiant | Seulement si Revisio sort de l'usage personnel |

Risques pour l'ensemble :

| Risque | Ce qui est fait |
|---|---|
| Échéance : examens début février 2027 | Ordre de priorité E01 à E04 ; développement par agent. |
| Cours longs : extraction des PDF, longueur des réponses | Critère de choix d'OQ-1. |
| Chapitres mal déterminés par Claude | INV-11 ; l'étudiant peut corriger le découpage. |
| Quotas de l'abonnement | Critère de choix d'OQ-1 ; OKR-2 réduit la consommation. |
| Erreurs de contenu (cas Henderson et Venkatraman) | INV-1, INV-2, INV-4 ; contrôle par tirage (OKR-3). |
