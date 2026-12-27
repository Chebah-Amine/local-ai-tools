---
title: "Revisio v1"
template: prd
label: "Initiative PRD"
version: 1.7.0
status: final
created: "2026-12-20"
updated: "2026-12-27"
sources:
  - "../brief-revisio/brief-revisio.md (Product Brief v1.4.0, final)"
  - "Besoins exprimés par l'utilisateur"
  - "Mesures de tokens du 2026-12-26 sur le cours test (dynamique des systèmes)"
---

# Revisio v1

## Table of Contents

- [Problem and users](#problem-and-users) — problème, utilisateur unique, abonnement sans clé API
- [OKRs](#okrs) — OKR-1 à OKR-6, paliers, mesure, référence de tokens
- [Scope and non-goals](#scope-and-non-goals) — v1 par priorité, vision, échéance février 2027
- [Invariants](#invariants) — INV-1 à INV-13, règles de contenu, de découpage et de design
- [Shared nouns and seams](#shared-nouns-and-seams) — cours, chapitre, support, format fixe, design, Claude
- [Journeys](#journeys) — UJ-1 à UJ-3
- [Capabilities Matrix](#capabilities-matrix) — CAP-1 à CAP-8
- [Epic map](#epic-map) — E01 à E05, ordre de livraison, premier épique
- [Deferred decisions and risks](#deferred-decisions-and-risks) — OQ-1 à OQ-8, risques

## Problem and users

Lecteurs : l'étudiant qui construit Revisio, l'architecte et les agents de code qui le bâtissent. Source : [brief Revisio](../brief-revisio/brief-revisio.md).

**Problème.** Pour chaque cours de master, l'étudiant demande aujourd'hui à Claude une application complète, à partir de fiches déjà prêtes : 103 465 tokens de sortie mesurés sur le cours test, interface réécrite (1 800 lignes pour « Révisions Archi Tech »), format qui change d'une génération à l'autre. La qualité de fond est déjà là (sources citées, compléments, corrections). Deux faiblesses restent : des schémas pauvres (ASCII dans un bloc de code) et des erreurs de contenu, qui exigent une vérification.

**Ce qu'est Revisio.** L'étudiant dépose un cours (PDF, diapos, notes) et obtient ses supports de révision dans un format constant. L'interface est écrite une fois ; pour chaque cours, Claude ne produit que le contenu, dans un format de données fixe. Claude est appelé sur l'abonnement de l'étudiant, sans clé API. L'application est aussi agréable à relire : simple, belle, cohérente et dynamique, au niveau de « Révisions Archi Tech » sans en copier le design.

**Pour qui.** Un seul utilisateur : l'étudiant de master, pour ses propres cours. Ses matières vont du qualitatif (urbanisation des SI) au calcul (disponibilité, adressage IP) et à la modélisation (dynamique des systèmes). Non-utilisateurs : les autres étudiants (aucun partage en v1).

## OKRs

Paliers : **Passable** = le minimum pour déclarer la v1 utilisable ; **Bon** = la cible de la v1 ; **Excellent** = l'ambition à long terme, qui dit où le design doit laisser de la place. Ces valeurs sont indicatives : le vrai critère est que l'outil marche au quotidien et que les schémas soient convaincants, descriptifs et bien choisis.

**Objectif 1 — Réviser plusieurs cours dans une seule application, pour une fraction du coût actuel.**

| ID | Mesure | Aujourd'hui | Passable | Bon | Excellent | Comment et quand | Épiques |
|---|---|---|---|---|---|---|---|
| **OKR-1 — Interface intacte** (SC-1) | Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| **OKR-2 — Moins de tokens** (SC-2) | Tokens de sortie pour générer les QCM et les cartes d'un cours, à partir de ses fiches | ~56 500 (part comparable de l'application générée en une fois) | −30 % (≤ 39 500) | −40 % (≤ 34 000) | −50 % (≤ 28 000) | Réflexion, relectures, réparations et échecs compris. Seuils du cours test (4 chapitres) ; pour un autre cours, au prorata : 9 900, 8 500 et 7 000 par chapitre. Lu à chaque cours, une fois ses QCM et ses cartes générés. | E03, E04 (mesure : E01) |

**Objectif 2 — Un contenu assez fiable pour réviser sans rouvrir les diapos ni demander à Claude.**

| ID | Mesure | Aujourd'hui | Passable | Bon | Excellent | Comment et quand | Épiques |
|---|---|---|---|---|---|---|---|
| **OKR-3 — Sources exactes** (SC-3) | Sur 15 affirmations tirées au hasard dans une fiche, celles dont la source citée dit bien ce qui est affirmé | Erreurs constatées (Henderson et Venkatraman) | 13/15 | 15/15 | 15/15 sur chaque fiche de chaque cours | Tirage et contrôle par l'utilisateur, à chaque fiche. | E01 |
| **OKR-4 — Schémas suffisants** (SC-4) | Chapitres dont l'utilisateur juge les schémas suffisants (grille oui/non) | ASCII, insuffisant | 70 % | 90 % | 100 % | Jugement de l'utilisateur, à chaque chapitre. | E02 |
| **OKR-5 — Révision autonome** (SC-5) | Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |

**Objectif 3 — Une application qu'on a envie d'ouvrir pour réviser.**

| ID | Mesure | Aujourd'hui | Passable | Bon | Excellent | Comment et quand | Épiques |
|---|---|---|---|---|---|---|---|
| **OKR-6 — Interface agréable** | Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

Contre-mesures :
- OKR-3 et OKR-4 gardent OKR-2 honnête : une baisse de tokens obtenue en appauvrissant le contenu ne compte pas.
- Le nombre de cartes et de questions est relevé avec OKR-2. Référence du cours test : 142 cartes et 74 questions. À lui seul, un score obtenu avec moins ne prouve pas de gain.
- Les tokens des fiches, de la détection des chapitres et des schémas sont relevés à part, à chaque cours.

### Référence de tokens (OKR-2)

Mesures du 2026-12-26 sur le cours test : dynamique des systèmes, 4 chapitres, 122 diapos, Opus, effort `medium`, tokens de sortie.

| Génération | Tokens | Détail |
|---|---|---|
| Application complète en une fois, à partir des 4 fiches, non recopiées dedans | 103 465 | dont 13 886 de réflexion |
| Fiches par Revisio | 144 226 | rédaction 123 376, relecture 20 230, réparation 620 ; environ 36 000 par chapitre |
| Détection des chapitres par Revisio | 222 | — |

L'application contient plus que les supports comparés. Ses 103 465 tokens sont répartis selon la part de caractères de chaque bloc dans le fichier produit :

| Bloc de l'application | Part | Tokens estimés | Dans la référence |
|---|---|---|---|
| Interface (CSS, moteur) | 30 % | ~31 000 | Oui : Revisio ne la régénère pas |
| Cartes et QCM | 25 % | ~25 600 | Oui : Revisio les produit aussi |
| Cartes mentales et schémas | 12 % | ~12 700 | Non : hors schémas |
| Exercices calculés, cas, autres exercices | 33 % | ~34 200 | Non : hors v1 |
| **Référence** | **55 %** | **~56 500** | |

- **Fiches hors de la référence et hors du score :** l'étudiant a normalement ses fiches avant de demander l'application. Les compter d'un seul côté fausserait la comparaison.
- **Ce que l'objectif ne dit pas :** un cours complet dans Revisio, fiches comprises, coûte plus que l'application seule. OKR-2 prouve un gain sur les QCM et les cartes, pas sur le total.
- **Seuils :** à volume égal, écrire les cartes et les QCM coûte environ 25 600 tokens, et environ 30 000 avec la même part de relecture et de réparation que les fiches (17 %). Bon est donc accessible à volume égal ; Excellent demande un format plus sobre.

Reste non mesuré :
- le coût des fiches faites hors de Revisio, donc le gain ou la perte sur un cours entier (OQ-7) ;
- le coût réel des QCM et des cartes dans Revisio, avant E03 et E04 ;
- les tokens de chaque bloc : la répartition suppose autant de tokens par caractère partout, réflexion comprise, et le moteur compté sert aussi les exercices et les cartes mentales, ce qui gonfle un peu la référence ;
- la variation d'une génération ou d'un cours à l'autre : une seule mesure, sur un seul cours.

## Scope and non-goals

**Fin de la v1** : générer tous les supports v1 pour plusieurs cours, et réviser avec l'application au quotidien. Échéance : examens début février 2027.

Dans la v1, par priorité :
1. Fiche détaillée par chapitre, avec le socle (format fixe, dépôt du cours, interface commune).
2. Design de l'interface, appliqué aux écrans existants et repris par les supports suivants.
3. Schémas travaillés.
4. QCM.
5. Cartes mémoire.

Les cinq épiques sont livrés avant février 2027 : le développement est fait par un agent, pas en temps humain.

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
- **INV-13 — Design commun :** Revisio shall afficher chaque écran selon le design choisi par l'étudiant (`DESIGN.md`), en thème clair et en thème sombre. S'applique à partir d'E05.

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
| **Design** | Les règles visuelles communes à tous les écrans (couleurs, typographie, composants, mouvements), dans `DESIGN.md` | proposé, choisi |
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
- **UJ-2 — Réviser un chapitre :** l'étudiant ouvre un cours, puis un de ses chapitres (CAP-2, E01), lit la fiche avec ses schémas (E01, E02), puis s'entraîne sur les QCM (E03) et les cartes (E04), dans un même design (CAP-8, E05), sans Claude ni diapos.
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
| CAP-1 | **Dépôt et lecture d'un cours** : sources (PDF, diapos, notes) lues, chapitres déterminés par Claude d'après les titres et le contexte | E01 | OKR-1 |
| CAP-2 | **Format fixe et interface commune** : navigation par cours, puis par chapitre, état des supports, notification d'échec | E01 (socle), E02–E04 (y ajoutent leur type) | OKR-1 |
| CAP-3 | **Fiche détaillée sourcée** | E01 | OKR-3, OKR-5 |
| CAP-4 | **Schémas travaillés et vérifiés** | E02 | OKR-4, OKR-5 |
| CAP-5 | **QCM sourcés** | E03 | OKR-2, OKR-5 |
| CAP-6 | **Cartes mémoire sourcées** | E04 | OKR-2, OKR-5 |
| CAP-7 | **Mesure des tokens par génération** : par support, comparée à la référence d'OKR-2 | E01 | OKR-2 |
| CAP-8 | **Design agréable et commun** : règles visuelles choisies par l'étudiant, appliquées à tous les écrans | E05, puis E02–E04 (l'appliquent à leurs écrans) | OKR-5, OKR-6 |

## Epic map

Le socle reste dans E01. Ordre de livraison : **E01, E05, E02, E03, E04**, tous avant février 2027. Les identifiants ne donnent pas l'ordre.

```mermaid
flowchart LR
  E01[E01 Fiche et socle] --> E05[E05 Design]
  E05 --> E02[E02 Schémas] --> E03[E03 QCM] --> E04[E04 Cartes]
```

### E01: Fiche par chapitre
CAP-1, CAP-2 (socle), CAP-3, CAP-7. L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune. Vérifiable : le cours de dynamique des systèmes donne une fiche par chapitre, et au moins 13 affirmations sur 15 tirées au hasard citent une source exacte (OKR-3, Passable). Fait bouger OKR-1, OKR-3, OKR-5 et porte la mesure d'OKR-2. Ne dépend d'aucun épique.

Saved for this epic:
- Porte le socle : format fixe, dépôt du cours, interface commune.
- Détermination des chapitres et découpage stable (INV-11, INV-12).
- Notification d'échec et marquage du support échoué (INV-7, INV-10).

### E05: Design de l'interface
CAP-8. L'étudiant révise ses fiches dans une interface simple, belle et dynamique, dont le design sert ensuite aux schémas, aux QCM et aux cartes. Vérifiable : l'étudiant répond quatre fois oui à la grille d'OKR-6 sur chaque écran d'E01, en thème clair et en thème sombre. Fait bouger OKR-5, OKR-6. A besoin des écrans et des fiches d'E01. Passe avant E02, E03 et E04, qui réutilisent les mêmes écrans.

Saved for this epic:
- Commence par un `DESIGN.md` et des maquettes HTML sur les vraies fiches, en deux directions visuelles. L'étudiant en choisit une avant tout code (OQ-8).
- Applique ensuite le design choisi aux écrans existants, sans régénérer les fiches.
- Référence : « Révisions Archi Tech » (une page, onglets de chapitre en couleur, thèmes clair et sombre, cartes à retourner, quiz avec correction immédiate, cartes mentales, schémas, jauges de progression). Viser l'équivalent, pas la copie.
- Attente de l'étudiant : « quelque chose de simple, mais quelque chose qui soit beau, agréable à relire ».
- Les maquettes contiennent du contenu de cours : elles restent hors du dépôt git, qui est public. `DESIGN.md` n'en contient pas et y entre.
- Aucun nouvel outil ni plugin payant.

### E02: Schémas travaillés
CAP-4. Les fiches gagnent des schémas qui montrent le processus, le mécanisme ou l'exemple du chapitre, vérifiés avant affichage. Vérifiable : l'étudiant juge les schémas suffisants sur au moins 70 % des chapitres. Fait bouger OKR-4, OKR-5. A besoin du format fixe et de l'interface d'E01, et du design d'E05.

Saved for this epic:
- Contre-exemple : le schéma de disponibilité en ASCII du partiel blanc.
- Pas des concepts reliés par des flèches.

### E03: QCM
CAP-5. L'étudiant s'entraîne sur des QCM sourcés par chapitre, dans une interface QCM écrite une fois. Vérifiable : un deuxième cours affiche ses QCM sans modifier l'interface. Fait bouger OKR-5, OKR-1, OKR-2. A besoin du format fixe et de l'interface d'E01, et du design d'E05.

### E04: Cartes mémoire
CAP-6. L'étudiant révise des cartes mémoire sourcées par chapitre, dans une interface cartes écrite une fois. Vérifiable : un deuxième cours affiche ses cartes sans modifier l'interface. Fait bouger OKR-5, OKR-1, OKR-2. A besoin du format fixe et de l'interface d'E01, et du design d'E05.

**Premier épique : E01.** Il porte le socle dont dépendent les quatre autres, et la fiche est la priorité n°1 de la v1.

## Deferred decisions and risks

| ID | Décision ou question | Qui tranche | Quand |
|---|---|---|---|
| **OQ-1 — Piste technique** | (a) artefact claude.ai + `sample`, (b) génération depuis Claude Code, ou mixte. Critères : qualité et vérification des schémas (priorité forte), cours longs, quotas, correction en direct future, installation et usage sous Windows. | Architecte | Avant E01 |
| **OQ-2 — Représentation des schémas** | Mermaid, SVG, description déclarative… et manière de les vérifier. Le format fixe d'E01 doit laisser la place à ce choix. | Architecte | Avec OQ-1, au plus tard avant E02 |
| **OQ-3 — Comptage des tokens** | Aligner le score de l'architecture et de `npm run tokens` sur OKR-2 : QCM et cartes seuls, fiches et détection à part, nouveaux seuils. | Architecte | Avant E03 |
| **OQ-4 — Cours en anglais** | Supports gardés en anglais (choix pressenti, INV-6) ou traduits. | L'étudiant | Avant le premier cours en anglais |
| **OQ-5 — Langue dans `AGENTS.md`** | `AGENTS.md` impose le français pour le contenu généré ; à aligner sur INV-6. | L'étudiant | Après validation du PRD |
| **OQ-6 — Traçabilité des concurrents** | Vérifier l'hypothèse du brief sur les outils génériques. | L'étudiant | Seulement si Revisio sort de l'usage personnel |
| **OQ-7 — Coût des fiches hors de Revisio** | Mesurer une fiche générée en une fois pour un chapitre du cours test, face aux ~36 000 tokens de Revisio, puis décider si les fiches ont besoin d'un objectif. | L'étudiant | Avant de juger OKR-2 sur un cours entier |
| **OQ-8 — Direction visuelle** | Choisir une des deux directions présentées en maquettes. | L'étudiant | Au début d'E05, avant tout code |

Risques pour l'ensemble :

| Risque | Ce qui est fait |
|---|---|
| Échéance : examens début février 2027 | Ordre E01, E05, E02, E03, E04 ; développement par agent. |
| Cours longs : extraction des PDF, longueur des réponses | Critère de choix d'OQ-1. |
| Chapitres mal déterminés par Claude | INV-11 ; l'étudiant peut corriger le découpage. |
| Quotas de l'abonnement | Critère de choix d'OQ-1 ; OKR-2 réduit le coût des QCM et des cartes ; une fiche prête n'est pas régénérée. Les fiches restent le premier poste, suivi à part (OQ-7). |
| Choix du design qui retarde les supports suivants | Deux directions seulement, choisies sur maquettes ; E05 se limite aux écrans existants. |
| Erreurs de contenu (cas Henderson et Venkatraman) | INV-1, INV-2, INV-4 ; contrôle par tirage (OKR-3). |
