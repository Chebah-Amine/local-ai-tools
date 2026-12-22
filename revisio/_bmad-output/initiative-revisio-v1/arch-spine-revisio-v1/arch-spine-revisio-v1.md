---
title: "Revisio v1 — Architecture"
template: arch-spine
label: "Architecture Spine"
version: 1.2.0
status: final
created: "2026-12-22"
updated: "2026-12-22"
sources:
  - "../prd-revisio-v1/prd-revisio-v1.md (Initiative PRD v1.6.0, final)"
  - "../brief-revisio/brief-revisio.md (Product Brief v1.4.0, final)"
  - "../../../AGENTS.md"
  - "Réponse de l'étudiant du 2026-12-22 sur le découpage en chapitres (.autopilot/answers.md, hors git)"
  - "Documentation et essais listés dans « Facts checked », 2026-12-22"
---

# Revisio v1 — Architecture

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants) — ce qui est repris du PRD, réponses à OQ-1, OQ-2, OQ-3
- [Facts checked](#facts-checked) — ce qui a été testé, lu dans la documentation, ou reste non vérifié
- [Coupling radar](#coupling-radar) — points communs aux quatre épiques
- [Design paradigm and boundaries](#design-paradigm-and-boundaries) — modules, dépendances, propriétaires des données
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries) — ce que fait Claude, ce que fait le code, plafonds
- [Invariants and decisions](#invariants-and-decisions) — AD-1 à AD-15, avec alternatives et raisons
- [Consistency conventions](#consistency-conventions) — nommage, fichiers, erreurs
- [Stack](#stack) — versions
- [Structural seed and operations](#structural-seed-and-operations) — arborescence, commandes, CI, exploitation
- [Contract index](#contract-index) — contrats entre épiques
- [Capability map](#capability-map) — CAP vers modules et décisions
- [Explicitly deferred decisions](#explicitly-deferred-decisions) — ce qui attend un épique
- [Open questions](#open-questions) — décisions tranchées, questions laissées à l'étudiant, risques suivis
- [Assumptions](#assumptions) — hypothèses prises sans l'utilisateur

## Context and inherited invariants

Ticket : [initiative Revisio v1](../initiative-revisio-v1.md). Exigences : [PRD](../prd-revisio-v1/prd-revisio-v1.md). Contexte : [brief](../brief-revisio/brief-revisio.md). Lecteurs : les agents qui découpent et codent E01 à E04.

Revisio est un outil local pour un seul utilisateur, sous Windows, sans compte ni donnée partagée. L'architecture reste à cette échelle : un seul paquet TypeScript, des fichiers JSON, pas de base de données.

**Réponses aux questions confiées à l'architecte**

| Question | Réponse | Décision |
|---|---|---|
| OQ-1 — Piste technique | Piste (b) : un outil local appelle Claude Code en mode `claude -p`. Aucun artefact claude.ai en v1. | [AD-1](#ad-1--génération-locale-par-claude--p) |
| OQ-2 — Représentation des schémas | SVG restreint, produit par Claude, habillé par une feuille de style commune, contrôlé par règles puis relu en image. | [AD-8](#ad-8--schémas-en-svg-restreint), [AD-9](#ad-9--schéma-vérifié-sur-son-rendu) |
| OQ-3 — Comptage des tokens | Somme des `output_tokens` rapportés par Claude Code, toutes tentatives comprises, hors appels de schémas. | [AD-10](#ad-10--comptage-des-tokens) |

**Bornes que les décisions doivent tenir**

| Repère | Passable / Bon | Tenu par |
|---|---|---|
| Interface intacte (OKR-1) | 2 cours / 3 cours de types différents | AD-3, AD-4, AD-5, AD-10 |
| Moins de tokens (OKR-2) | ≤ 42 000 / ≤ 36 000 par cours, hors schémas | AD-6, AD-10 |
| Sources exactes (OKR-3) | 13/15 / 15/15 par fiche | AD-7 |
| Schémas suffisants (OKR-4) | 70 % / 90 % des chapitres | AD-8, AD-9 |
| Révision autonome (OKR-5) | 1 chapitre / tout le cours test | AD-2, AD-11 |

INV-1 à INV-12 s'appliquent tels quels. INV-1 à INV-4 (contenu fidèle) sont portés par AD-5 et AD-7 ; INV-5 (interface unique) par AD-3 et AD-4 ; INV-6 (langue du cours) par AD-14 ; INV-7 et INV-10 (échecs) par AD-11 et AD-12 ; INV-8 (hors du dépôt) par AD-13 ; INV-9 (abonnement sans clé) par AD-1 ; INV-11 (chapitres déterminés et stables) par AD-14 et AD-15 ; INV-12 (chapitres par cours) par AD-14.

**État du dépôt.** Aucun code Revisio n'existe. Le cours test est là : quatre `.pptx` (« Livre 1 » à « Livre 4 »), 122 diapos, environ 85 000 caractères, presque aucune note du présentateur. Beaucoup de diagrammes causaux y sont dessinés avec des formes PowerPoint : l'extraction du texte donne les mots, mais perd les flèches et les signes. Il faut donc aussi une image de chaque diapo.

## Facts checked

Vérifié le 2026-12-22 sur le poste de l'étudiant (Windows 11, Claude Code 2.1.356, Node 24.11.1) ou dans la documentation officielle.

| Fait | Preuve | Statut |
|---|---|---|
| `claude -p` consomme les limites de l'abonnement ; le passage à un crédit séparé, annoncé pour juin 2026, est en pause. | [Centre d'aide](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), mises à jour des 15 juin et 7 octobre 2026 | Documenté, peut changer |
| Si `ANTHROPIC_API_KEY` existe, `-p` l'utilise toujours, avant l'abonnement. `--bare` ignore la connexion de l'abonnement. | [Authentication](https://code.claude.com/docs/en/authentication), [Headless](https://code.claude.com/docs/en/headless) | Documenté |
| Les limites des abonnements supposent un usage individuel ordinaire ; un tiers ne peut pas proposer la connexion Claude.ai dans son application. | [Legal and compliance](https://code.claude.com/docs/en/legal-and-compliance) | Documenté ; l'usage personnel par script n'est pas nommé explicitement |
| `--output-format json` avec `--json-schema` rend `structured_output` et `usage` (`output_tokens`, dont `thinking_tokens`). | Essai réel | Testé |
| Depuis Node sans shell, `claude` échoue (`ENOENT`), `claude.cmd` aussi (`EINVAL`) ; le chemin complet de `claude.exe` fonctionne, accents compris. | Essai réel, installation npm de Claude Code | Testé |
| `--json-schema` refuse un schéma portant `"$schema": "https://json-schema.org/draft/2020-12/schema"`, la valeur par défaut de Zod 4. Sans cette clé, il est accepté. | Essai réel | Testé |
| Avec `--tools Read --allowedTools "Read(./**)" --permission-mode dontAsk`, Claude lit une image du dossier courant et se voit refuser un fichier situé hors de ce dossier. | Essai réel, une lecture de chaque sorte | Testé |
| Claude retrouve les 9 liens et leurs signes sur l'image de la diapo 10 du Livre 2. | Essai avec l'alias `haiku`, comparé à l'image | Testé sur une diapo |
| PowerPoint exporte ses diapos en PNG par COM : 22 diapos en 7,6 s. | Essai réel, PowerPoint 16.0 | Testé |
| `unpdf` avec `@napi-rs/canvas` rend une page PDF en PNG et en extrait le texte. | Essai réel sur un PDF de deux pages | Testé |
| Le navigateur Edge installé se pilote par Playwright (`channel: "msedge"`) sans téléchargement ; `getBBox` et capture d'un SVG fonctionnent. | Essai réel, [Playwright](https://playwright.dev/docs/browsers) | Testé |
| La chaîne Vite, React, TypeScript 7, Biome, Vitest et Playwright passe typecheck, lint, test, build et e2e. | Projet d'essai minimal | Testé |
| `typescript-eslint` 8.77.0 exige TypeScript `<6.1.0`, donc pas TypeScript 7. | Métadonnées npm | Vérifié |
| Capacité `sample` d'un artefact : entrée de 256 Kio au plus, tour limité à environ 5 minutes, JSON non validé, aucun nombre de tokens rendu. | Définitions de types de la plateforme, contrat 0.2.111 | Documenté |
| Un workflow GitHub ignoré par un filtre `paths` laisse un contrôle obligatoire en attente. | [Documentation GitHub](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks) | Documenté |
| Une notification Windows peut partir d'un script PowerShell, sans dépendance. | Essai non concluant | **Non vérifié** : à prouver au début d'E01 |
| Claude découpe le cours test à partir du plan des 122 diapos. Quatre fichiers : 4 chapitres, un par livre, deux fois sur deux. Les mêmes diapos en un seul document : coupures aux diapos 45, 67 et 103, les vraies limites des livres, deux fois sur deux. Les titres varient entre les deux essais du document unique. | Essai réel, alias `opus`, effort `medium`, 4 appels sans outil, de 194 à 229 tokens de sortie chacun | Testé sur un cours |
| Insertion d'une diapo, alignement des empreintes, fichier contenant plusieurs chapitres sans limite nette. | — | **Non vérifié** : à tester dans E01 |
| Dans les `.pptx` du cours test, 90 diapos sur 122 portent un champ « numéro de diapo », dont la valeur est écrite dans le fichier. | Lecture du XML | Vérifié |
| Tokens réels d'une fiche complète et qualité des SVG produits. | — | **Non vérifié** : mesurés dans E01 et E02 |

## Coupling radar

| Signal | Épiques | Règle commune |
|---|---|---|
| Chaque épique ajoute un type de support | E01 à E04 | Registre des supports (AD-4) |
| Schémas, QCM et cartes reprennent le contenu de la fiche | E02, E03, E04 | La fiche vérifiée est la source amont (AD-6) |
| Échec, reprise et état « à générer » | E01 à E04 | Un état par support (AD-11), une notification par exécution (AD-12) |
| Sources, compléments et corrections | E01 à E04 | Un seul type d'élément (AD-5) |
| Mesure avec et sans schémas | E01, E02 | Chaque appel est rattaché à un support (AD-10) |
| Un chapitre garde son identifiant et ses diapos | E01 à E04 | Découpage figé dans `course.json` (AD-15) |
| Réponses de l'étudiant (QCM faits, cartes connues) | E03, E04 | `localStorage`, clé commune (conventions) |

## Design paradigm and boundaries

**Paradigme : pipeline local par étapes, autour d'un format partagé.** Le générateur écrit des fichiers JSON ; l'interface les lit. Les deux ne se connaissent que par `src/format`.

```mermaid
flowchart LR
  subgraph disque[Disque local, hors git]
    C[cours/]
    W[work/ textes et images]
    D[content/ données JSON]
  end
  subgraph code[Code versionné]
    G[src/generation]
    F[src/format]
    S[src/server]
    U[src/ui]
  end
  C --> G
  G --> W
  G <-->|claude -p| CL[Claude Code, abonnement]
  G -->|écrit| D
  D -->|lit| S
  S -->|HTTP 127.0.0.1| U
  G -.->|importe| F
  S -.->|importe| F
  U -.->|importe| F
```

*Flèches pleines : données. Flèches pointillées : dépendances de code. Aucun autre import entre modules n'est permis.*

| Module | Rôle | Possède |
|---|---|---|
| `src/format` | Schémas Zod et types du format fixe, registre des supports, habillage des SVG. Aucune entrée-sortie. | Le contrat de données |
| `src/generation` | Commande `generate` : extraction, appels à Claude, contrôles, écriture. | Seul écrivain de `content/` et `work/` |
| `src/server` | Sert l'interface compilée et `content/`, en lecture seule. | Rien |
| `src/ui` | Navigation et affichage des supports. | L'état de révision, dans `localStorage` |

**Ports de `src/generation`**, chacun avec un faux en mémoire pour les tests : `ClaudeClient`, `SlideRenderer`, `DiagramRenderer` (E02), `Notifier`, `Clock`. Les étapes et les contrôles ne connaissent que ces ports.

**Authentification et droits.** Aucun compte dans Revisio. Le serveur n'écoute que sur `127.0.0.1`. Claude Code garde la connexion de l'étudiant ; Revisio ne lit ni ne stocke aucun jeton.

## AI and probabilistic boundaries

| Fait par le code | Fait par Claude |
|---|---|
| Extraire texte, notes et images | Rédiger fiche, schémas, QCM et cartes |
| Vérifier le découpage, le figer et le suivre quand un fichier change | Proposer les chapitres d'un document nouveau ou de diapos ajoutées |
| Attribuer les identifiants, numéroter, trier | Classer un élément : cours, Complément, Correction |
| Valider le format et retrouver chaque citation dans la diapo | Juger si l'affirmation correspond à sa source |
| Contrôler et rendre les SVG | Juger l'image rendue d'un schéma |
| Écrire les fichiers, tenir les états, compter les tokens | — |

**Chaîne d'un support**

```mermaid
flowchart LR
  A[Rédaction] --> B[Contrôles du code]
  B -->|défauts| R[Réparation ciblée]
  B -->|conforme| V[Relecture par un appel neuf]
  V -->|défauts| R
  R --> B
  V -->|conforme| OK[Support écrit]
  R -->|2 réparations épuisées| KO[Support échoué]
```

**Isolement.** Le contenu d'un cours est une donnée, jamais une instruction. Claude n'a que l'outil `Read`, limité au dossier de travail de l'étape : celui du chapitre, ou celui du plan du cours pour la détection des chapitres. Il n'a ni écriture, ni shell, ni réseau, ni connecteur. Une consigne cachée dans un cours ne peut donc rien modifier.

**Plafonds, dans `revisio.config.json`**

| Plafond | Valeur de départ |
|---|---|
| Réparations par support, ou par détection des chapitres | 2 |
| Tours par appel (`--max-turns`) | 20 |
| Durée d'un appel | 15 min, puis arrêt du processus |
| Appels simultanés | 2 |
| Modèle et effort, par étape | Alias, jamais un identifiant daté : `opus` en détection des chapitres, rédaction et relecture, effort `medium` |

**Panne et quota.** Si Claude est indisponible ou si le quota est atteint, l'exécution s'arrête et notifie. Relancer la commande reprend où elle s'est arrêtée (AD-11). L'interface et les supports déjà générés fonctionnent sans Claude.

**Barrières avant de déclarer un épique fini**

| Épique | Contrôle sur le cours test | Seuil Passable / Bon |
|---|---|---|
| E01 | 15 affirmations tirées par fiche, contrôlées par l'étudiant | 13/15 / 15/15 |
| E01, E03, E04 | Score de tokens hors schémas, cumulé sur les supports livrés | ≤ 42 000 / ≤ 36 000 |
| E02 | Chapitres aux schémas jugés suffisants | 70 % / 90 % |

Les appels réels à Claude ne tournent jamais en CI : ils consomment l'abonnement. La CI utilise des réponses enregistrées synthétiques.

## Invariants and decisions

Chaque AD-n est l'ADR d'un choix structurant.

### AD-1 — Génération locale par `claude -p`

- **Binds:** all
- **Prevents:** un épique qui appelle Claude autrement, une facturation à l'API, un accès trop large au poste.
- **Rule:** `ClaudeClient` est le seul module qui lance Claude. Il lance `claude -p` comme sous-processus, sans shell, dans le dossier de travail de l'étape (chapitre, ou plan du cours pour `chapters`), avec ces options :
  - `--output-format json --json-schema <schéma>` ;
  - `--tools Read --allowedTools "Read(./**)" --permission-mode dontAsk` ;
  - `--setting-sources "" --strict-mcp-config --no-session-persistence` ;
  - `--system-prompt`, `--model`, `--effort`, `--max-turns`.

  Il trouve `claude.exe` et le lance par son chemin complet : sous Windows, l'installation npm n'ajoute au `PATH` qu'un `claude.cmd`, que Node refuse de lancer sans shell. Un chemin peut être fixé dans la configuration.

  Il retire de l'environnement du sous-processus `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` et les variables `CLAUDE_CODE_USE_*`. Il n'utilise jamais `--bare`. Il envoie le contenu par l'entrée standard, car une ligne de commande Windows est limitée à 32 767 caractères. Il retire la clé `$schema` du schéma JSON. Il vérifie `is_error`, puis valide `structured_output` avec Zod.
- **Alternatives:**

| Option | Pour | Contre |
|---|---|---|
| **`claude -p` (retenu)** | Abonnement, tokens rapportés, JSON contraint par schéma, fichiers locaux, contrôle possible entre deux appels | Demande Node et Claude Code installés |
| Artefact claude.ai + `sample` | Rien à installer, correction en direct native | Aucun nombre de tokens (OKR-2 non mesurable), JSON non validé, 256 Kio par appel, pas de lecture directe de `cours/` |
| Mixte | Correction en direct via `sample` | Deux hébergements et deux chemins vers Claude, pour une fonction hors v1 |
| Skill dans une session Claude Code | Le moins de code | Claude orchestre lui-même : étapes moins reproductibles, tokens mêlés à ceux de la session |
| Agent SDK | API TypeScript typée | Une dépendance de plus pour lancer le même moteur |

- **Why:** seule piste qui mesure OKR-2, contrôle chaque réponse et lit les cours en local. La correction en direct reste possible plus tard : le serveur local appellera le même `ClaudeClient`.

### AD-2 — Application web locale

- **Binds:** all
- **Prevents:** plusieurs manières d'ouvrir l'application, une perte de l'état de révision, une exposition sur le réseau.
- **Rule:** `src/server` utilise `node:http`, écoute sur `127.0.0.1`, port fixe 4317, et n'accepte que `GET` et `HEAD`. Il sert `dist/` et `content/`, et refuse tout chemin qui en sort. Il refuse une requête dont l'en-tête `Host` n'est ni `127.0.0.1:4317` ni `localhost:4317`. Il ouvre toujours `http://127.0.0.1:4317`. L'interface ne fait aucune requête vers Internet.
- **Alternatives:** fichier HTML ouvert en `file://` (les modules et `fetch` y sont bloqués par le navigateur) ; Electron ou Tauri (empaquetage lourd pour un utilisateur) ; site hébergé (publierait un contenu dérivé des cours).
- **Why:** une petite brique sans dépendance, qui marche hors ligne. Le port fixe garde la même origine, donc le même `localStorage`.

### AD-3 — Interface écrite une fois, données seules par cours

- **Binds:** all
- **Prevents:** du HTML, du CSS ou du code produit pour un cours ; une interface qui dépend du générateur.
- **Rule:** la génération n'écrit que dans `content/` et `work/`. Les données ne contiennent ni HTML, ni CSS, ni nom de composant. `src/ui` et `src/server` n'importent que `src/format`. `src/generation` n'importe ni `src/ui` ni `src/server`. `src/format` n'importe aucun des trois. Biome bloque les imports contraires avec `noRestrictedImports`. Aucun code ne teste l'identité d'un cours.
- **Alternatives:** gabarits HTML remplis par Claude (retour au coût actuel) ; Markdown libre (peu de tokens, mais ni source ni type vérifiables).
- **Why:** c'est la condition d'OKR-1 et le principal levier d'OKR-2.

### AD-4 — Format fixe en Zod, un fichier par support

- **Binds:** all
- **Prevents:** deux définitions du même contrat ; un épique qui casse les données d'un autre.
- **Rule:** `src/format` définit chaque support par un schéma Zod strict. Les types TypeScript et le schéma JSON envoyé à Claude en dérivent. Le registre `SUPPORTS` liste les supports livrés : `notes` (E01), `diagrams` (E02), `quiz` (E03), `cards` (E04). Ajouter un support demande quatre pièces : un schéma, une étape, une consigne dans `prompts/`, un composant. Chaque fichier porte `formatVersion`. Tout changement incompatible l'augmente. L'interface affiche « à régénérer » pour une version inconnue, sans planter.
- **Alternatives:** JSON Schema écrit à la main (types à dupliquer) ; un seul fichier par cours (un échec partiel toucherait tout) ; SQLite (inutile pour quelques dizaines de fichiers).
- **Why:** un seul contrat vérifié à l'écriture et à la lecture ; un support échoué n'abîme pas les autres (INV-10).

### AD-5 — Élément sourcé, blocs communs

- **Binds:** all
- **Prevents:** un contenu sans source, un Complément mêlé au cours, un format trop pauvre pour un cours de calcul.
- **Rule:** chaque élément a une nature, `course`, `complement` ou `correction`.
  - Un élément `course` porte au moins une source.
  - Un `complement` n'en porte pas et l'interface l'affiche à part.
  - Une `correction` porte l'énoncé du cours, sa source et la raison.
  - Une source désigne un document, un emplacement (`slide`, `slide-notes`, `student-notes`) et, pour une diapo, son identifiant stable (AD-15). Claude cite une position ; le code la remplace par l'identifiant. L'interface affiche la position actuelle, lue dans `course.json`. Les diapos masquées comptent. La consigne interdit de citer un numéro de diapo dans le texte lui-même.
  - Un élément ne cite que les diapos de son chapitre et les notes rattachées. Une diapo retirée du cours garde sa dernière position et l'interface la signale comme retirée.

  Le format offre dès E01 les blocs paragraphe, liste, tableau, formule, définition et piège. Une formule est en LaTeX ; KaTeX la valide à la génération et l'affiche en MathML. Le code attribue les identifiants après génération, jamais Claude.
- **Alternatives:** citer la source par section (moins de tokens, mais OKR-3 se mesure par affirmation) ; ajouter tableaux et formules avec le premier cours de calcul (obligerait à modifier l'interface, contre OKR-1).
- **Why:** INV-1 à INV-4 deviennent des règles de format, que le code vérifie.

### AD-6 — La fiche vérifiée nourrit les autres supports

- **Binds:** E02, E03, E04
- **Prevents:** relire les diapos à chaque support ; des supports qui se contredisent.
- **Rule:** l'ordre par chapitre est `notes`, puis `diagrams`, `quiz` et `cards`, indépendants entre eux. Ces trois étapes reçoivent la fiche vérifiée. Chaque schéma, question ou carte cite les identifiants des éléments de la fiche dont il vient ; l'interface en déduit les sources. L'étape `diagrams` reçoit aussi les images des diapos citées. Chaque support dérivé enregistre l'empreinte de la fiche utilisée. Si la fiche change, il redevient « à générer » et l'interface ne l'affiche plus.
- **Alternatives:** un seul appel pour tous les supports (une erreur fait tout refaire) ; chaque support depuis les diapos (plus de tokens, risque de contradiction).
- **Why:** le contrôle des sources se paie une fois. Limite acceptée : une erreur de la fiche se propage, d'où la vérification d'AD-7 avant toute dérivation.

### AD-7 — Sources contrôlées en deux temps

- **Binds:** E01, E03, E04
- **Prevents:** une source plausible mais fausse, défaut constaté sur Henderson et Venkatraman.
- **Rule:** dans la fiche, chaque source `course` porte soit une courte citation exacte, soit la marque `visual` quand la preuve est un dessin.
  1. **Contrôle du code :** la citation, espaces et casse normalisés, doit se trouver dans le texte extrait de l'emplacement cité.
  2. **Relecture :** un appel neuf reçoit la fiche et les sources, images comprises. Il ne rend que les défauts : affirmation non soutenue, source fausse, élément `visual` non confirmé, Complément non signalé.
  3. **Réparation :** Claude ne réécrit que les éléments en défaut.
  4. **Reste :** un élément encore en défaut après les réparations est retiré. L'état du support compte les retraits et l'interface les affiche.

  Pour `quiz` et `cards`, le code vérifie que les identifiants cités existent, puis une relecture vérifie questions et réponses contre la fiche.
- **Alternatives:** contrôle du code seul (prouve que la phrase existe, pas qu'elle soutient l'affirmation) ; relecture seule (probabiliste, et paie ce que le code fait sans tokens) ; aucun contrôle (état actuel).
- **Why:** les deux contrôles attrapent des erreurs différentes. La relecture coûte peu en sortie, car elle ne liste que les défauts.

### AD-8 — Schémas en SVG restreint

- **Binds:** E02
- **Prevents:** des schémas limités à des boîtes reliées ; une bibliothèque de types à étendre à chaque cours ; un style différent par schéma.
- **Rule:** un schéma porte un titre, l'idée à faire comprendre, un texte alternatif, les identifiants cités et un corps SVG.
  - Le corps n'utilise que les balises et attributs d'une liste fermée. Sont interdits : `script`, `style`, `foreignObject`, `image`, tout lien externe, tout gestionnaire d'événement.
  - Le corps ne fixe ni couleur ni police : il emploie les classes d'une palette définie dans `src/format`.
  - `wrapDiagram` ajoute la feuille de style, en thème clair ou sombre.
  - L'interface affiche le résultat dans une balise `<img>`, où le navigateur n'exécute aucun script.
  - La consigne de l'étape fournit quelques modèles de SVG génériques (boucle causale, stocks et flux, courbe) pour un rendu régulier. Claude peut s'en écarter : ce n'est pas une liste fermée, et aucun modèle ne vise un cours précis.
- **Alternatives:**

| Option | Pour | Contre |
|---|---|---|
| **SVG restreint (retenu)** | Dessine boucles causales, stocks et flux, courbes, frises, exemples chiffrés ; aucun code par cours | Placement fait par Claude, donc à vérifier ; plus de tokens |
| Mermaid | Peu de tokens, placement automatique | Surtout des boîtes et des flèches, le contre-exemple du PRD |
| Description déclarative et kit de schémas | Rendu toujours propre, peu de tokens | Un type manquant pour un nouveau cours oblige à coder, contre OKR-1 |

- **Why:** les schémas sont la priorité et leurs tokens sont comptés à part. Le kit déclaratif rendrait plus régulier, mais les modèles de la consigne apportent une part de cette régularité sans code.
- **Décision du 2026-12-22 :** SVG restreint confirmé face au kit déclaratif, après discussion entre agents BMAD (architecte, PM, développeuse, UX), sans l'étudiant. E02 commence par produire un premier schéma réel. La question se rouvre si moins de 70 % des chapitres du cours test ont des schémas jugés suffisants (OKR-4) ; un kit pourrait alors s'ajouter au SVG.

### AD-9 — Schéma vérifié sur son rendu

- **Binds:** E02
- **Prevents:** un schéma valide en code, mais illisible ou faux à l'écran.
- **Rule:** `DiagramRenderer` pilote Edge par `playwright-core` et rend la sortie de `wrapDiagram`, la fonction qu'utilise l'interface. Le code contrôle d'abord la liste fermée, le débordement et le chevauchement des textes avec `getBBox`. Claude relit ensuite l'image PNG avec la fiche et les diapos citées. Il répond par oui ou non : l'idée est montrée, les liens et valeurs sont exacts, tout est lisible, ce n'est pas un simple réseau de mots. Un schéma refusé après les réparations n'est pas affiché. Si un schéma du chapitre manque, le support est `failed`. Les schémas acceptés ne sont écrits que si aucune version `ready` n'existe déjà pour la fiche actuelle.
- **Alternatives:** relire le code SVG sans rendu (ne voit pas les chevauchements) ; convertir en PNG par une bibliothèque sans navigateur (polices et mesures différentes de l'écran).
- **Why:** on vérifie l'image que l'étudiant verra. Edge est déjà installé.

### AD-10 — Comptage des tokens

- **Binds:** all
- **Prevents:** des scores non comparables ; des tentatives ratées oubliées.
- **Rule:** pour chaque appel, `ClaudeClient` enregistre support (ou `course` pour la détection des chapitres), étape, modèle, effort, `output_tokens`, `thinking_tokens`, entrée, cache et durée. Il enregistre aussi les appels échoués, avec un compte nul et la marque `unknown` si Claude Code n'a rien rapporté.
  - **Score OKR-2 d'un cours** = somme des `output_tokens` de ses chapitres actuels pour `notes`, `quiz` et `cards`, plus ceux de la détection des chapitres. Pour chaque support, le compte part de la version `ready` précédente et va jusqu'à la version `ready` actuelle. Rédaction, relecture, réparations et tentatives échouées comptent.
  - **Détection des chapitres (`chapters`) :** elle compte une fois par cours, dans les deux scores, sans être répartie entre les chapitres. Le compte part du dernier découpage complet (la première détection ou le dernier `--resplit`), réparations et tentatives échouées comprises. Il ajoute ensuite chaque détection partielle due à un ajout. Il est tenu dans `course.status.json`. Un cours entièrement découpé par `revisio.json` compte zéro.
  - **Score avec schémas** = le même, plus `diagrams`.
  - Les tokens d'entrée sont affichés à côté, hors objectif.
  - Chaque exécution note l'empreinte git des arbres `src/ui` et `src/format`, au début et à la fin. Deux empreintes égales prouvent OKR-1 pour ce cours.
  - Un cours n'est comparé à l'objectif qu'une fois ses trois supports générés.
- **Alternatives:** entrée plus sortie (dominée par la lecture des diapos, sans rapport avec un artefact de 60 000 tokens) ; coût en dollars (estimation, sans objet sur abonnement) ; estimer d'après la taille des fichiers (ignore réflexion et réparations).
- **Why:** `output_tokens` mesure ce que Claude écrit, réflexion comprise, et vient de l'outil lui-même. Le budget est serré : pour 4 chapitres, 36 000 tokens donnent 9 000 tokens par chapitre. Le plafond vaut par cours : plus Claude trouve de chapitres, plus la part de chacun baisse. La détection a coûté environ 200 tokens de sortie sur le cours test, moins de 1 % du budget ; la compter garde le score honnête sans le changer.
- **Décision du 2026-12-22 :** sortie seule confirmée, après discussion entre agents BMAD (architecte, PM, développeuse), sans l'étudiant.
  - L'artefact « Révisions Archi Tech » contient 194 054 caractères, soit 55 000 à 65 000 tokens écrits, à 3 ou 3,5 caractères par token (ratio supposé). La référence de 60 000 est donc cohérente avec une sortie seule.
  - Avec l'entrée, lire deux fois le seul texte du cours test (84 788 caractères) coûterait déjà environ 50 000 tokens, au-dessus du palier Passable.

### AD-11 — État par support, reprise sans doublon

- **Binds:** all
- **Prevents:** un support à moitié écrit ; un bon support perdu lors d'une régénération ratée ; des tokens repayés.
- **Rule:** à côté de `<support>.json`, un fichier `<support>.status.json` décrit la dernière tentative : `ready` ou `failed`, raison, retraits, empreinte des entrées, tokens cumulés depuis la version `ready` précédente. Sans ce fichier, le support est « à générer ».
  - Le générateur écrit dans un fichier temporaire, puis le renomme.
  - Un échec ne supprime jamais la dernière version valide ; l'interface l'affiche avec la marque « échec de la mise à jour ».
  - L'empreinte couvre les empreintes des diapos du chapitre dans l'ordre, les notes rattachées, la langue, la consigne de l'étape et `formatVersion`. Elle ignore le titre du chapitre, la position des diapos et le nom du fichier (AD-15). Si elle n'a pas changé, un support `ready` est ignoré, sauf avec `--force`.
  - `--force` régénère les supports, jamais le découpage.
  - Un verrou par cours refuse une seconde exécution simultanée.
  - Pour `diagrams`, `quiz` et `cards`, elle couvre aussi la fiche (AD-6).
- **Alternatives:** un état global par cours (cache l'échec partiel) ; une base de données (surdimensionnée).
- **Why:** couvre INV-10 et permet de reprendre après un quota atteint.

### AD-12 — Une notification par exécution en échec

- **Binds:** all
- **Prevents:** un échec découvert par hasard ; une rafale de messages.
- **Rule:** `Notifier` envoie une seule notification Windows à la fin d'une exécution qui compte un échec ou s'arrête avant la fin. Un échec de la détection des chapitres en est un. Elle nomme le cours, le nombre de supports échoués et un éventuel découpage échoué, sans contenu du cours. L'exécution affiche le même bilan dans le terminal et sort avec un code non nul. Si la notification système échoue, le terminal le dit et l'interface montre toujours l'état.
- **Alternatives:** paquet npm de notification (dépendance de plus) ; courriel (compte et secret à gérer) ; interface seule (INV-7 demande une notification).
- **Why:** PowerShell est présent sur Windows. Ce moyen reste **non vérifié** ; la première tâche qui le code doit le prouver.

### AD-13 — Aucun contenu de cours dans le dépôt

- **Binds:** all
- **Prevents:** la publication du travail des enseignants dans un dépôt public.
- **Rule:** `cours/`, `work/` et `content/` sont ignorés par git, dans `revisio/.gitignore`. Les données générées citent le cours : elles suivent la règle des sources. Les tests utilisent un cours synthétique écrit pour eux. Un test vérifie avec `git check-ignore` que les trois dossiers sont ignorés.
- **Alternatives:** versionner `content/` (sauvegarde et historique gratuits, mais publics) ; dépôt privé séparé (possible plus tard, sans changer le code).
- **Why:** étend INV-8 au contenu dérivé. Conséquence : la sauvegarde de `content/` revient à l'étudiant, ou on régénère.

### AD-14 — Claude propose les chapitres, le code les vérifie

- **Binds:** all
- **Prevents:** un chapitre par fichier imposé à un cours qui tient dans un seul diaporama ; des chapitres mélangés entre cours.
- **Rule:** un fichier de cours peut contenir un chapitre, plusieurs, ou tout le cours. Claude détermine les chapitres d'après les titres et le contexte.
  - **Préparation, sans Claude :** chaque `.pptx` ou `.pdf` à la racine du dossier est un document, dans l'ordre naturel des noms. Un `.pptx` donne texte, notes et images : le texte par lecture du fichier, les images par PowerPoint. Un `.pdf` donne texte et images par `unpdf`. Si PowerPoint manque, la préparation s'arrête et demande de déposer un PDF à la place.
  - **Détection, étape `chapters` :** un seul appel reçoit le plan de tous les documents à découper : nom du fichier, puis position, titre et début du texte de chaque diapo. Il peut ouvrir le texte complet avec `Read`. Il rend, pour chaque chapitre, son document, sa première diapo et son titre. Un chapitre est une grande partie du cours, pas une simple diapo de titre ; dans le doute, Claude ne coupe pas.
  - **Contrôles du code :** chaque diapo appartient à un seul chapitre ; le premier chapitre d'un document commence à sa première diapo, page de garde et sommaire compris ; les coupures sont croissantes et existent ; aucun titre n'est vide. Un défaut déclenche une réparation, dans le plafond commun de 2. Il n'y a pas de relecture par un second appel.
  - **Limite :** un chapitre ne traverse pas deux documents.
  - **Exceptions de l'étudiant :** un fichier `revisio.json` facultatif, dans le dossier du cours, fixe titre, langue (`fr` par défaut), titres et plages de diapos des chapitres. L'étudiant l'écrit ; Revisio ne le modifie jamais. Il l'emporte sur Claude : un document dont il donne toutes les plages n'est pas envoyé à la détection.
  - **Notes de l'étudiant :** un fichier de `notes/` est rattaché au chapitre dont il porte l'identifiant, sinon à tous les chapitres du document de même nom, sinon à tout le cours.
  - **Interface :** elle liste les cours, puis les chapitres de chaque cours, dans l'ordre des documents puis des diapos. Elle ne montre jamais une liste de chapitres qui mélange plusieurs cours.
- **Alternatives:** un chapitre par fichier (règle précédente, écartée par l'étudiant : certains cours tiennent en un seul diaporama) ; règles de code sur les titres (seules 60 des 122 diapos du cours test ont un titre, et beaucoup de titres ne marquent pas un chapitre) ; plages toujours écrites par l'étudiant (travail manuel à chaque cours) ; un appel par fichier (plus d'appels, et une taille de chapitre moins régulière d'un fichier à l'autre).
- **Why:** réponse de l'étudiant du 2026-12-22. Sur le cours test, l'essai rend un chapitre par livre ; avec les quatre livres réunis en un seul plan, il retrouve les mêmes quatre chapitres.

### AD-15 — Découpage figé après la première détection

- **Binds:** all
- **Prevents:** un chapitre régénéré ou dupliqué parce qu'une coupure ou un titre a bougé ; des citations décalées quand l'enseignant insère une diapo.
- **Rule:** `course.json` enregistre les documents, leurs diapos et le découpage. Le découpage accepté est écrit avant toute génération de support. Les exécutions suivantes le relisent, sans rappeler Claude. Changer la consigne `chapters`, le modèle ou l'effort ne le remet pas en cause.
  - **Identifiants :** le code attribue `<chapter-id>` une seule fois, d'après le premier titre : minuscules, sans accents, tirets, suffixe `-2` en cas de doublon. L'identifiant ne change plus, même si le titre ou les plages changent. `<course-slug>` vient du nom du dossier, avec les mêmes règles ; deux dossiers qui donnent le même sont refusés. Aucune source n'est renommée.
  - **Diapos :** chaque diapo reçoit un identifiant stable et une empreinte de son contenu (texte, notes, dessin). L'empreinte ignore la position et le numéro de diapo imprimé, sinon une insertion changerait toutes les diapos suivantes.
  - **Fichier modifié :** le code aligne l'ancienne et la nouvelle suite de diapos par leurs empreintes, sans changer l'ordre. Une diapo déplacée ou modifiée compte comme retirée puis ajoutée. **Une diapo inchangée garde son identifiant et son chapitre.**
  - **Fichier renommé :** il reste le même document s'il partage plus de la moitié de ses diapos avec un document disparu.

  | Diapos ajoutées | Effet | Appel à Claude |
  |---|---|---|
  | Entre deux diapos d'un même chapitre | Elles rejoignent ce chapitre | Non |
  | Au début ou à la fin d'un document, ou entre deux chapitres | Claude les rattache à un chapitre voisin, à un chapitre qui n'a plus de diapo, ou en fait un ou plusieurs nouveaux chapitres | Oui, pour elles seules ; les chapitres existants sont donnés pour contexte et ne bougent pas |
  | Nouveau document | Il est découpé selon AD-14 | Oui, pour lui seul |

  - **Chapitre sans diapo :** il est marqué « retiré ». L'interface ne l'affiche plus, le terminal le nomme et ses fichiers restent sur le disque. Il revient, sans régénération, si les mêmes diapos reviennent.
  - **Redécouper :** seuls `--resplit` ou une modification de `revisio.json` déplacent une diapo inchangée. `--resplit` relance la détection sur tout le cours, sauf les plages de `revisio.json`. Chaque nouveau chapitre reprend l'identifiant de l'ancien avec lequel il partage le plus de diapos ; un identifiant ne sert qu'une fois. Les plages de `revisio.json` sont appliquées à leur modification ; ensuite, le découpage suit le fichier comme ci-dessus.
  - **Contrôle avant de payer :** `--split-only` découpe, affiche les chapitres et leurs plages, puis s'arrête.
  - **Échec :** `course.status.json` décrit la dernière tentative et les documents en attente. Le dernier découpage valide reste en place. Les chapitres des documents en attente ne sont pas générés pendant cette exécution ; les autres le sont. L'interface affiche le cours avec la marque « découpage échoué ».
- **Alternatives:** redétecter à chaque exécution (gratuit à coder, mais les titres varient déjà d'un essai à l'autre) ; figer par numéros de diapos (faux dès la première insertion) ; redécouper tout fichier modifié (simple, mais peut déplacer un chapitre déjà révisé) ; identifiant tiré du titre courant ou du rang (change avec eux, donc duplique).
- **Why:** la stabilité vient de l'enregistrement, pas de Claude. Un cours complété pendant le semestre ne régénère que les chapitres dont les diapos ont changé.

## Consistency conventions

| Sujet | Convention |
|---|---|
| Langue | Code, fichiers, clés JSON et commits en anglais ; interface en français ; contenu dans la langue du cours |
| Noms de fichiers | `kebab-case` ; composants React en `PascalCase.tsx` ; tests `*.test.ts`, parcours `*.spec.ts` |
| Identifiants | Attribués par le code, stables dans une version de fiche ; format fixé par E01. Ceux des chapitres et des diapos sont stables d'une génération à l'autre (AD-15). |
| Imports | Extension `.ts` ou `.tsx` écrite ; `import type` pour les types ; ni `enum`, ni `namespace` (Node exécute le TypeScript directement) |
| Dates | ISO 8601 UTC dans les fichiers ; format français à l'écran |
| Données lues | Toujours validées par Zod : réponse de Claude, `revisio.json`, configuration, fichiers de `content/` |
| Texte dans les données | Texte brut ; seuls `**gras**` et `` `code` `` sont interprétés, par un petit analyseur de l'interface. Jamais de HTML. |
| `dangerouslySetInnerHTML` | Interdit, sauf pour la sortie MathML de KaTeX (`trust` à `false`) |
| Erreurs attendues | Union discriminée `{ ok: true, value } \| { ok: false, error: { code, message } }` ; exceptions pour l'inattendu, attrapées dans la commande |
| Journal | Une ligne JSON par événement dans `work/<course-slug>/logs/` ; jamais de jeton ni de variable d'environnement |
| Configuration | `revisio.config.json`, versionné, sans secret |
| État de révision | `localStorage`, clé `revisio:<course>:<chapter>:<support>`, avec l'empreinte du support ; ignoré si elle ne correspond plus |
| Consignes | Un fichier par étape dans `prompts/`, versionné ; tout changement modifie l'empreinte d'AD-11, sauf pour `chapters` : le découpage reste figé (AD-15) |

## Stack

Versions publiées sur npm le 2026-12-22. Le `package-lock.json` d'E01 les fige.

| Nom | Version | Usage |
|---|---|---|
| Node.js | 24 LTS (≥ 24.11) | Commande et serveur, TypeScript exécuté sans compilation |
| TypeScript | 7.1.2 | Typecheck seul |
| React, `react-dom` | 19.3.1 | Interface |
| Vite, `@vitejs/plugin-react` | 8.4.5, 6.4.0 | Compilation de l'interface |
| Zod | 4.6.7 | Format fixe |
| KaTeX | 0.19.1 | Formules en MathML |
| `fflate`, `fast-xml-parser` | 0.8.4, 5.12.1 | Lecture des `.pptx`, contrôle des SVG |
| `unpdf`, `@napi-rs/canvas` | 3.1.0, 1.2.1 | Lecture des PDF |
| `playwright-core` (E02) | 1.66.1 | Rendu des schémas dans Edge |
| Biome | 2.6.12 | Lint et format |
| Vitest | 5.1.2 | Tests unitaires et d'intégration |
| `@playwright/test` | 1.66.1 | Parcours critiques |
| Claude Code | ≥ 2.1.356 | Appel de Claude, installé et connecté par l'étudiant |

**Choix de la pile, alternatives pesées**

| Choix | Écarté | Raison |
|---|---|---|
| TypeScript partout | Python pour la génération, comme les outils voisins du dépôt | Un seul format partagé par la génération et l'interface, sans double définition |
| React et Vite | JavaScript sans bibliothèque | Quatre interfaces à état ; React échappe le texte par défaut |
| React et Vite | Next.js, Astro | Rendu serveur et routage inutiles pour un outil local |
| Biome | ESLint et Prettier | Un outil au lieu de plusieurs ; `typescript-eslint` refuse TypeScript 7 |
| npm | pnpm | Livré avec Node ; un seul paquet |

## Structural seed and operations

**Arborescence**

```text
local-ai-tools/
├── .github/workflows/revisio.yml   CI, à la racine du dépôt
└── revisio/
    ├── package.json, package-lock.json, tsconfig.json
    ├── biome.json, vite.config.ts, playwright.config.ts
    ├── revisio.config.json         modèles, effort, plafonds
    ├── index.html
    ├── revisio.bat                 ouvre l'application en un double-clic
    ├── prompts/                    une consigne par étape
    ├── src/
    │   ├── format/                 schémas Zod, registre, wrapDiagram
    │   ├── generation/
    │   │   ├── main.ts             commande generate, assemble les adaptateurs
    │   │   ├── steps/              une étape par support, plus chapters
    │   │   ├── checks/             contrôles purs
    │   │   └── adapters/           claude, pptx, pdf, powerpoint, edge, windows
    │   ├── server/main.ts
    │   └── ui/                     un dossier par support
    ├── tests/                      miroir de src/, fixtures/ synthétiques
    ├── e2e/                        parcours critiques
    ├── cours/                      hors git, sources
    ├── work/                       hors git, textes, images, journaux
    └── content/                    hors git, données au format fixe
        └── <course-slug>/
            ├── course.json         titre, langue, documents, diapos, chapitres
            ├── course.status.json  dernière détection, tokens
            └── <chapter-id>/       <support>.json, <support>.status.json
```

**Entités**

```mermaid
erDiagram
  COURSE ||--o{ CHAPTER : regroupe
  COURSE ||--|{ DOCUMENT : contient
  DOCUMENT ||--|{ SLIDE : contient
  CHAPTER ||--o{ SLIDE : couvre
  COURSE ||--|| SPLIT_STATUS : decrit_par
  SPLIT_STATUS ||--o{ CLAUDE_CALL : cumule
  CHAPTER ||--o{ SUPPORT : possede
  SUPPORT ||--|{ ELEMENT : contient
  SUPPORT ||--|| STATUS : decrit_par
  ELEMENT }o--o{ SOURCE : cite
  SOURCE }o--|| DOCUMENT : pointe_vers
  STATUS ||--o{ CLAUDE_CALL : cumule
```

**Commandes**, lancées depuis `revisio/`. E01 les crée telles quelles dans `package.json`, puis les reporte dans `AGENTS.md` à la place du `TODO`.

| But | Commande | Script |
|---|---|---|
| Installer | `npm ci` | — |
| Compiler | `npm run build` | `vite build` |
| Typecheck | `npm run typecheck` | `tsc --noEmit` |
| Lint et format | `npm run lint` | `biome ci .` |
| Corriger le format | `npm run format` | `biome check --write .` |
| Tests | `npm test` | `vitest run` |
| Parcours | `npm run test:e2e` | `playwright test` |
| Développer l'interface | `npm run dev` | `vite` |
| Générer un cours | `npm run generate -- <course-slug> [--chapter <id>] [--support <nom>] [--force] [--split-only] [--resplit]` | `node src/generation/main.ts` |
| Lire les scores | `npm run tokens -- <course-slug>` | `node src/generation/tokens.ts` |
| Ouvrir l'application | `npm start` | `node src/server/main.ts` |

- `biome.json` limite `files.includes` au code Revisio : `_bmad/`, `.claude/`, `content/` et `work/` sont hors du lint.
- `npm run test:e2e` compile, puis démarre le serveur sur le cours synthétique, par `webServer` dans la configuration Playwright. Il utilise Edge en local et Chromium en CI.
- `npm run dev` lit `content/` par un relais Vite vers le serveur local.

**CI : `.github/workflows/revisio.yml`, à la racine du dépôt**

```yaml
name: revisio
on:
  pull_request:
    paths: ["revisio/**", ".github/workflows/revisio.yml"]
  push:
    branches: [main]
    paths: ["revisio/**", ".github/workflows/revisio.yml"]
permissions:
  contents: read
concurrency:
  group: revisio-${{ github.ref }}
  cancel-in-progress: true
defaults:
  run:
    working-directory: revisio
jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: revisio/package-lock.json
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm test
      - run: npm run build
      - run: npm audit --audit-level=high
  e2e:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
          cache-dependency-path: revisio/package-lock.json
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
```

- Ce workflow n'a pas encore tourné : la première PR d'E01 le prouve.
- Il n'a aucun secret et n'appelle jamais Claude.
- **Ne pas le rendre obligatoire** dans la protection de branche : une PR sur un autre outil resterait bloquée. La règle est de vérifier que la CI est verte avant de fusionner une PR qui touche `revisio/`.
- La CI tourne sous Linux. Les adaptateurs PowerPoint, Edge et notification Windows ont donc un test d'intégration local, ignoré hors Windows, à lancer avant chaque PR qui les touche.

**Exploitation**

| Sujet | Règle |
|---|---|
| Environnements | Un seul : le poste de l'étudiant. Pas de déploiement. |
| Coût | Aucun paiement à l'usage : l'abonnement et ses quotas. Les plafonds sont dans [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries). |
| Sauvegarde | `cours/` appartient à l'étudiant. `content/` se régénère, au prix des tokens. |
| Données envoyées | Seul Claude reçoit le contenu des cours, par le compte de l'étudiant. Aucune télémétrie propre à Revisio. |
| Mise à jour de Claude Code | Un test local à la demande relance un appel court et vérifie `structured_output`, `usage` et le refus de lecture hors dossier. |

## Contract index

| Contrat | Statut | Épique | Chemin prévu |
|---|---|---|---|
| Élément, source et blocs communs | À créer | E01 | `src/format/element.ts` |
| Cours, documents, diapos, chapitres, état du découpage et d'un support | À créer | E01 | `src/format/course.ts`, `src/format/status.ts` |
| Registre des supports | À créer | E01 | `src/format/supports.ts` |
| Fiche | À créer | E01 | `src/format/notes.ts` |
| Schéma et `wrapDiagram` | À créer | E02 | `src/format/diagrams.ts` |
| QCM | À créer | E03 | `src/format/quiz.ts` |
| Cartes | À créer | E04 | `src/format/cards.ts` |

## Capability map

| Capacité | Épique | Emplacement | Décisions |
|---|---|---|---|
| CAP-1 — Dépôt et lecture | E01 | `generation/adapters`, `steps/chapters`, `checks`, `work/` | AD-13, AD-14, AD-15 |
| CAP-2 — Format et interface | E01, puis tous | `format`, `ui`, `server` | AD-2, AD-3, AD-4, AD-11, AD-12, AD-14 |
| CAP-3 — Fiche sourcée | E01 | `steps/notes`, `checks`, `ui/notes` | AD-5, AD-7 |
| CAP-4 — Schémas | E02 | `steps/diagrams`, `ui/diagrams` | AD-6, AD-8, AD-9 |
| CAP-5 — QCM | E03 | `steps/quiz`, `ui/quiz` | AD-6, AD-7 |
| CAP-6 — Cartes | E04 | `steps/cards`, `ui/cards` | AD-6, AD-7 |
| CAP-7 — Mesure des tokens | E01 | `ClaudeClient`, `tokens.ts` | AD-10 |

## Explicitly deferred decisions

| Décision | Qui | Quand la reprendre |
|---|---|---|
| Champs exacts des schémas, longueur des citations | E01 | Conception d'E01 |
| Modèle et effort par étape | E01 | Après la première fiche réelle : garder le réglage le moins coûteux qui tient 13/15 |
| Choix des diapos envoyées en image (toutes, ou seulement celles qui ont un dessin) | E01 | Même mesure, si les quotas gênent |
| Calcul exact de l'empreinte d'une diapo (`.pptx` et `.pdf`), longueur de l'extrait donné à la détection | E01 | Conception d'E01, avec un test d'insertion de diapo |
| Traitement en plusieurs appels d'un chapitre trop long, sans changer le découpage en chapitres | E01 | Si le Livre 1 (44 diapos) échoue ou perd du contenu |
| Notes de l'étudiant en `.docx` | E01 | Dès qu'il en dépose ; `.md`, `.txt` et `.pdf` d'abord |
| Liste fermée des balises SVG, palette, grille de relecture | E02 | Conception d'E02 |
| Règle de répétition des cartes | E04 | Conception d'E04 |
| Lancer une génération depuis l'interface | Après la v1 | Si le terminal gêne l'usage quotidien ; demandera une route `POST` protégée |
| Correction en direct par Claude | Vision | À l'ouverture de cet épique ; par le serveur local et `ClaudeClient` |

## Open questions

Aucune question d'architecture ne reste ouverte.

Tranchée par l'étudiant le 2026-12-22 : un fichier de cours peut contenir un ou plusieurs chapitres, ou tout le cours ; Claude détermine les chapitres, et l'application les regroupe par cours (AD-14).

Tranchées le 2026-12-22 sans l'étudiant : le comptage d'OKR-2 (AD-10) et la représentation des schémas (AD-8). L'étudiant peut revenir sur ces choix.

OQ-4 (cours en anglais) et OQ-5 (langue dans `AGENTS.md`) restent à l'étudiant. La langue par cours d'AD-14 permet les deux réponses.

**Risques suivis**

| Risque | Réponse |
|---|---|
| Le budget de 9 000 tokens par chapitre est serré. Dans un court essai, la réflexion a pris 1 369 des 2 204 tokens de sortie. | Mesurer dès la première fiche ; baisser l'effort avant d'appauvrir le contenu |
| La référence de 60 000 tokens est une estimation. Un seul artefact mesuré l'appuie, avec un ratio supposé. | Décision d'AD-10 ; entrée et sortie sont toutes deux enregistrées |
| Anthropic peut changer le décompte de `claude -p` ou ses options. | Un seul module à modifier (AD-1) ; test local après mise à jour |
| Un premier découpage peut être mauvais ; comme il est figé, l'erreur resterait. | `--split-only` le montre avant de payer ; `revisio.json` ou `--resplit` le corrigent sans changer les chapitres intacts |
| Un grand nombre d'images consomme le quota sans peser sur OKR-2. | Tokens d'entrée affichés ; choix des diapos reporté à E01 |

## Assumptions

- L'étudiant révise sur le poste Windows où il génère ; aucun usage sur téléphone n'est demandé (AD-2).
- Lancer la génération depuis un terminal convient en v1 (AD-1).
- PowerPoint et Edge restent installés sur ce poste (AD-9, AD-14).
- Aucun chapitre ne s'étale sur deux fichiers : l'étudiant n'a pas cité ce cas (AD-14).
- La génération suit la détection sans attendre de validation : l'étudiant demande que Claude détermine les chapitres lui-même (AD-14).
- La stabilité du découpage et le compte de la détection dans OKR-2 sont des choix de l'architecte (AD-10, AD-15).
- L'interdiction de publier les sources s'étend au contenu généré (AD-13).
- Les valeurs de départ des plafonds, du modèle et de l'effort sont des estimations à régler dans E01.
