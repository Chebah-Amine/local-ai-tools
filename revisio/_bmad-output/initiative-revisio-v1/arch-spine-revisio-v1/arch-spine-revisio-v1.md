---
title: "Revisio v1 — Architecture"
template: arch-spine
label: "Architecture Spine"
version: 1.4.0
status: final
created: "2026-12-22"
updated: "2026-12-29"
sources:
  - "../prd-revisio-v1/prd-revisio-v1.md (Initiative PRD v1.7.0, final)"
  - "../brief-revisio/brief-revisio.md (Product Brief v1.5.0, final)"
  - "../../../AGENTS.md"
  - "Documentation et essais listés dans « Facts checked », 2026-12-22"
---

# Revisio v1 — Architecture

## Table of Contents

- [Context and inherited invariants](#context-and-inherited-invariants)
- [Facts checked](#facts-checked)
- [Coupling radar](#coupling-radar)
- [Design paradigm and boundaries](#design-paradigm-and-boundaries)
- [AI and probabilistic boundaries](#ai-and-probabilistic-boundaries)
- [Invariants and decisions](#invariants-and-decisions)
- [Consistency conventions](#consistency-conventions)
- [Stack](#stack)
- [Structural seed and operations](#structural-seed-and-operations)
- [Contract index](#contract-index)
- [Capability map](#capability-map)
- [Explicitly deferred decisions](#explicitly-deferred-decisions)
- [Open questions](#open-questions)
- [Assumptions](#assumptions)

## Context and inherited invariants

Ticket : [initiative Revisio v1](../initiative-revisio-v1.md). Exigences : [PRD](../prd-revisio-v1/prd-revisio-v1.md). Contexte : [brief](../brief-revisio/brief-revisio.md). Lecteurs : les agents qui découpent et codent E01 à E05. Ordre de livraison : E01, E05, E02, E03, E04.

Outil local pour un seul utilisateur, sous Windows, sans compte ni donnée partagée : un paquet TypeScript, des fichiers JSON, pas de base de données.

| Question du PRD | Réponse | Décision |
|---|---|---|
| OQ-1 — Piste technique | Un outil local appelle Claude Code en mode `claude -p`. Aucun artefact claude.ai en v1. | [AD-1](#ad-1--génération-locale-par-claude--p) |
| OQ-2 — Représentation des schémas | SVG restreint produit par Claude, style commun, contrôlé par règles puis relu en image. | [AD-8](#ad-8--schémas-en-svg-restreint), [AD-9](#ad-9--schéma-vérifié-sur-son-rendu) |
| OQ-3 — Comptage des tokens | Somme des `output_tokens` rapportés par Claude Code pour les QCM et les cartes, toutes tentatives comprises. Fiches, détection et schémas relevés à part. | [AD-10](#ad-10--comptage-des-tokens) |

| Repère à tenir | Passable / Bon | Tenu par |
|---|---|---|
| Interface intacte (OKR-1) | 2 cours / 3 cours de types différents | AD-3, AD-4, AD-5, AD-10 |
| Moins de tokens (OKR-2) | ≤ 39 500 / ≤ 34 000 pour les QCM et les cartes du cours test (4 chapitres), au prorata des chapitres ailleurs | AD-6, AD-10 |
| Sources exactes (OKR-3) | 13/15 / 15/15 par fiche | AD-7 |
| Schémas suffisants (OKR-4) | 70 % / 90 % des chapitres | AD-8, AD-9 |
| Révision autonome (OKR-5) | 1 chapitre / tout le cours test | AD-2, AD-11 |
| Interface agréable (OKR-6) | Quatre oui sur quatre, en clair et en sombre : écrans d'E01 / tous les écrans de la v1 | AD-16 |

INV-1 à INV-13 s'appliquent tels quels : contenu fidèle (INV-1 à INV-4) par AD-5 et AD-7 ; interface unique (INV-5) par AD-3 et AD-4 ; langue (INV-6) par AD-14 ; échecs (INV-7, INV-10) par AD-11 et AD-12 ; hors du dépôt (INV-8) par AD-13 ; abonnement sans clé (INV-9) par AD-1 ; chapitres stables (INV-11) par AD-14 et AD-15 ; chapitres par cours (INV-12) par AD-14 ; design commun (INV-13) par AD-16, à partir d'E05.

**État du dépôt.** Le code d'E01 existe : format, génération, serveur et trois écrans (cours, chapitres, fiche) en mise en page minimale. Le cours test est là : quatre `.pptx` (« Livre 1 » à « Livre 4 »), 122 diapos, environ 85 000 caractères, presque aucune note du présentateur. Beaucoup de diagrammes causaux y sont dessinés avec des formes PowerPoint : le texte extrait perd les flèches et les signes. Il faut donc aussi une image de chaque diapo.

## Facts checked

Vérifié le 2026-12-22 sur le poste de l'étudiant (Windows 11, Claude Code 2.1.356, Node 24.11.1) ou dans la documentation officielle.

| Fait | Statut |
|---|---|
| `claude -p` consomme les limites de l'abonnement ; le passage à un crédit séparé, annoncé pour juin 2026, est en pause. | [Documenté](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan), peut changer |
| `ANTHROPIC_API_KEY` passe avant l'abonnement ; `--bare` ignore la connexion de l'abonnement. | Documenté : [Authentication](https://code.claude.com/docs/en/authentication), [Headless](https://code.claude.com/docs/en/headless) |
| Les limites des abonnements supposent un usage individuel ordinaire ; un tiers ne peut pas proposer la connexion Claude.ai. | [Documenté](https://code.claude.com/docs/en/legal-and-compliance) ; l'usage personnel par script n'est pas nommé |
| `--json-schema` rend `structured_output` et `usage` (`output_tokens`, dont `thinking_tokens`), mais refuse la clé `$schema` 2020-12 que Zod 4 ajoute. | Testé |
| Depuis Node sans shell, `claude` et `claude.cmd` échouent ; le chemin complet de `claude.exe` fonctionne, accents compris. | Testé |
| Avec les droits d'AD-1, Claude lit une image du dossier courant et se voit refuser un fichier extérieur. | Testé, une lecture de chaque sorte |
| Claude retrouve les 9 liens et leurs signes sur l'image de la diapo 10 du Livre 2. | Testé sur une diapo, alias `haiku` |
| PowerPoint exporte 22 diapos en PNG par COM en 7,6 s ; `unpdf` avec `@napi-rs/canvas` rend une page PDF en PNG et son texte. | Testé, PowerPoint 16.0 |
| Edge installé se pilote par Playwright (`channel: "msedge"`) sans téléchargement ; `getBBox` et capture d'un SVG fonctionnent. | Testé ; [Playwright](https://playwright.dev/docs/browsers) |
| La pile ci-dessous passe typecheck, lint, test, build et e2e. | Testé, projet minimal |
| Un workflow GitHub ignoré par un filtre `paths` laisse un contrôle obligatoire en attente. | [Documenté](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks) |
| Claude découpe le cours test en un chapitre par livre avec quatre fichiers, et retrouve les mêmes limites (diapos 45, 67 et 103) avec un seul document. Les titres varient entre les deux essais du document unique. | Testé sur un cours, deux essais par cas, `opus`, effort `medium`, 194 à 229 tokens de sortie par appel |
| 90 des 122 diapos du cours test portent un numéro de diapo écrit dans le fichier. | Vérifié, XML |
| Une notification Windows peut partir d'un script PowerShell, sans dépendance. | **Non vérifié** (essai non concluant) : à prouver au début d'E01 |
| Insertion d'une diapo, alignement des empreintes, fichier à plusieurs chapitres sans limite nette. | **Non vérifié** : à tester dans E01 |
| Tokens de sortie sur le cours test : application en une fois 103 465 ; fiches par Revisio 144 226, soit environ 36 000 par chapitre ; détection 222. | Mesuré le 2026-12-26, une seule fois : [référence du PRD](../prd-revisio-v1/prd-revisio-v1.md#référence-de-tokens-okr-2) |
| Tokens réels des QCM et des cartes, qualité des SVG produits. | **Non vérifié** : à mesurer dans E03, E04 et E02 |

## Coupling radar

| Signal | Épiques | Règle commune |
|---|---|---|
| Chaque épique ajoute un type de support | E01 à E04 | Registre des supports (AD-4) |
| Schémas, QCM et cartes reprennent la fiche | E02, E03, E04 | La fiche vérifiée est la source amont (AD-6) |
| Échec, reprise et état « à générer » | E01 à E04 | Un état par support (AD-11), une notification par exécution (AD-12) |
| Sources, compléments et corrections | E01 à E04 | Un seul type d'élément (AD-5) |
| Tokens mesurés par support | E01 à E04 | Chaque appel est rattaché à un support (AD-10) |
| Écrans et schémas partagent couleurs et thèmes | E05, puis E02 à E04 | Un seul design, des jetons dans `src/format` (AD-16) |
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
| `src/format` | Schémas Zod et types du format fixe, registre des supports, jetons du design, habillage des SVG. Aucune entrée-sortie. | Le contrat de données, les valeurs du design |
| `src/generation` | Commande `generate` : extraction, appels à Claude, contrôles, écriture. | Seul écrivain de `content/` et `work/`, sauf `work/_design/` (AD-16) |
| `src/server` | Sert l'interface compilée et `content/`, en lecture seule. | Rien |
| `src/ui` | Navigation et affichage des supports. | L'état de révision, dans `localStorage` |

**Ports de `src/generation`**, chacun avec un faux en mémoire pour les tests : `ClaudeClient`, `SlideRenderer`, `DiagramRenderer` (E02), `Notifier`, `Clock`. Les étapes et les contrôles ne connaissent que ces ports.

**Authentification.** Aucun compte dans Revisio. Claude Code garde la connexion de l'étudiant ; Revisio ne lit ni ne stocke aucun jeton.

## AI and probabilistic boundaries

| Fait par le code | Fait par Claude |
|---|---|
| Extraire texte, notes et images | Rédiger fiche, schémas, QCM et cartes |
| Vérifier, figer et suivre le découpage | Proposer les chapitres |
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

**Isolement.** Le contenu d'un cours est une donnée, jamais une instruction. Claude n'a que l'outil `Read`, limité au dossier de travail de l'étape : ni écriture, ni shell, ni réseau, ni connecteur. Une consigne cachée dans un cours ne peut donc rien modifier.

**Plafonds, dans `revisio.config.json`**

| Plafond | Valeur de départ |
|---|---|
| Réparations par support, ou par détection des chapitres | 2 |
| Tours par appel (`--max-turns`) | 20 |
| Durée d'un appel | 15 min, puis arrêt du processus |
| Appels simultanés | 2 |
| Modèle et effort, par étape | Un alias, jamais un identifiant daté : `opus`, effort `medium`, en détection, rédaction et relecture, sauf les QCM et les cartes, rédigés avec `sonnet` et relus avec `opus` |

**Panne et quota.** Si Claude est indisponible ou le quota atteint, l'exécution s'arrête et notifie ; relancer la commande reprend où elle s'est arrêtée (AD-11). L'interface et les supports déjà générés fonctionnent sans Claude.

**Barrières avant de déclarer un épique fini**, mesurées sur le cours test aux seuils du [tableau des repères](#context-and-inherited-invariants) : E01, les sources de chaque fiche (OKR-3) ; E02, les schémas jugés suffisants (OKR-4) ; E04, le score de tokens des QCM et des cartes (OKR-2) ; E05, puis E02, E03 et E04, la grille de chaque écran livré, en clair et en sombre (OKR-6). E01 porte la mesure des tokens, sans seuil. E03 relève les tokens des QCM seuls, sans verdict.

Les appels réels à Claude ne tournent jamais en CI, car ils consomment l'abonnement : elle utilise des réponses enregistrées synthétiques.

## Invariants and decisions

### AD-1 — Génération locale par `claude -p`

- **Binds:** all
- **Prevents:** un second chemin vers Claude, une facturation à l'API, un accès trop large au poste.
- **Rule:** `ClaudeClient` est le seul module qui lance Claude : `claude -p` en sous-processus, sans shell, dans le dossier de travail de l'étape (chapitre, ou plan du cours pour `chapters`).
  - **Options :** `--output-format json --json-schema <schéma>` ; `--tools Read --allowedTools "Read(./**)" --permission-mode dontAsk` ; `--setting-sources "" --strict-mcp-config --no-session-persistence` ; `--system-prompt`, `--model`, `--effort`, `--max-turns`. Jamais `--bare`.
  - **Exécutable :** `claude.exe` par son chemin complet, trouvé par le code ou fixé dans la configuration ; Node ne lance pas `claude.cmd` sans shell.
  - **Environnement :** retirer `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` et `CLAUDE_CODE_USE_*`.
  - **Entrée et sortie :** contenu par l'entrée standard (ligne de commande Windows limitée à 32 767 caractères) ; schéma JSON sans clé `$schema` ; vérifier `is_error`, puis valider `structured_output` avec Zod.
- **Alternatives:** artefact claude.ai + `sample` (correction en direct native, mais tokens non mesurés, JSON non validé, 256 Kio par appel, pas d'accès à `cours/`) ; mixte (deux chemins vers Claude) ; skill Claude Code (moins reproductible, tokens mêlés à la session) ; Agent SDK (dépendance de plus, même moteur).
- **Why:** seule piste qui mesure OKR-2, contrôle chaque réponse et lit les cours en local. Elle demande Node et Claude Code installés.

### AD-2 — Application web locale

- **Binds:** all
- **Prevents:** une perte de l'état de révision, une exposition sur le réseau.
- **Rule:** `src/server` utilise `node:http` sur `127.0.0.1`, port fixe 4317, et n'accepte que `GET` et `HEAD`. Il sert `dist/` et `content/`, refuse tout chemin qui en sort et tout `Host` autre que `127.0.0.1:4317` ou `localhost:4317`. Il ouvre toujours `http://127.0.0.1:4317`. L'interface ne fait aucune requête vers Internet.
- **Alternatives:** `file://` (`fetch` bloqué) ; Electron ou Tauri (lourd) ; site hébergé (publierait le cours).
- **Why:** sans dépendance, hors ligne. Le port fixe garde le même `localStorage`.

### AD-3 — Interface écrite une fois, données seules par cours

- **Binds:** all
- **Prevents:** du HTML, du CSS ou du code produit pour un cours.
- **Rule:** la génération n'écrit que dans `content/` et `work/`. Les données ne contiennent ni HTML, ni CSS, ni nom de composant. `src/ui`, `src/server` et `src/generation` n'importent que `src/format`, qui n'importe aucun des trois ; Biome le bloque avec `noRestrictedImports`. Aucun code ne teste l'identité d'un cours.
- **Alternatives:** gabarits HTML remplis par Claude (coût actuel) ; Markdown libre (ni source ni type vérifiables).
- **Why:** condition d'OKR-1 et principal levier d'OKR-2.

### AD-4 — Format fixe en Zod, un fichier par support

- **Binds:** all
- **Prevents:** deux définitions du même contrat ; un épique qui casse les données d'un autre.
- **Rule:** un schéma Zod strict par support, dans `src/format`, dont dérivent les types TypeScript et le schéma JSON envoyé à Claude. Le registre `SUPPORTS` liste `notes` (E01), `diagrams` (E02), `quiz` (E03), `cards` (E04). Ajouter un support demande un schéma, une étape, une consigne et un composant. Chaque fichier porte `formatVersion`, augmenté à tout changement incompatible ; pour une version inconnue, l'interface affiche « à régénérer », sans planter.
- **Alternatives:** JSON Schema à la main (types dupliqués) ; un fichier par cours (un échec toucherait tout) ; SQLite (inutile à cette taille).
- **Why:** un contrat vérifié à l'écriture et à la lecture ; un support échoué n'abîme pas les autres (INV-10).

### AD-5 — Élément sourcé, blocs communs

- **Binds:** all
- **Prevents:** un contenu sans source, un Complément mêlé au cours, un format trop pauvre pour un cours de calcul.
- **Rule:**
  - **Nature :** `course` porte au moins une source ; `complement` n'en porte pas et s'affiche à part ; `correction` porte l'énoncé du cours, sa source et la raison.
  - **Source :** un document, un emplacement (`slide`, `slide-notes`, `student-notes`) et, pour une diapo, son identifiant stable (AD-15). Claude cite une position, diapos masquées comprises ; le code la remplace par l'identifiant. L'interface affiche la position actuelle, lue dans `course.json`. Le texte lui-même ne cite aucun numéro de diapo.
  - **Portée :** un élément ne cite que les diapos de son chapitre et les notes rattachées. Une diapo retirée du cours garde sa dernière position, signalée comme retirée.
  - **Blocs dès E01 :** paragraphe, liste, tableau, formule, définition, piège. Une formule est en LaTeX, validée par KaTeX à la génération et affichée en MathML.
  - **Identifiants :** attribués par le code, jamais par Claude.
- **Alternatives:** source par section (OKR-3 se mesure par affirmation) ; tableaux et formules plus tard (modifierait l'interface, contre OKR-1).
- **Why:** INV-1 à INV-4 deviennent des règles que le code vérifie.

### AD-6 — La fiche vérifiée nourrit les autres supports

- **Binds:** E02, E03, E04
- **Prevents:** relire les diapos à chaque support ; des supports qui se contredisent.
- **Rule:** par chapitre, `notes` d'abord, puis `diagrams`, `quiz` et `cards`, indépendants entre eux. Ces trois étapes reçoivent la fiche vérifiée ; `diagrams` reçoit aussi les images des diapos citées. Chaque schéma, question ou carte cite les identifiants des éléments de la fiche dont il vient ; l'interface en déduit les sources. Si l'empreinte de la fiche change, le support dérivé redevient « à générer » et n'est plus affiché.
- **Alternatives:** un seul appel pour tout (une erreur fait tout refaire) ; repartir des diapos (plus de tokens, contradictions).
- **Why:** le contrôle des sources se paie une fois. Limite acceptée : une erreur de la fiche se propage, d'où AD-7 avant toute dérivation.

### AD-7 — Sources contrôlées en deux temps

- **Binds:** E01, E03, E04
- **Prevents:** une source plausible mais fausse, défaut constaté sur Henderson et Venkatraman.
- **Rule:** dans la fiche, chaque source `course` porte une courte citation exacte, ou la marque `visual` quand la preuve est un dessin.
  1. **Code :** la citation, espaces et casse normalisés, doit se trouver dans le texte de l'emplacement cité.
  2. **Relecture :** un appel neuf reçoit la fiche et les sources, images comprises. Il ne rend que les défauts : affirmation non soutenue, source fausse, `visual` non confirmé, Complément non signalé.
  3. **Réparation :** Claude ne réécrit que les éléments en défaut.
  4. **Reste :** un élément encore en défaut est retiré ; l'interface affiche le nombre de retraits.

  Pour `quiz` et `cards`, le code vérifie que les identifiants cités existent, puis une relecture vérifie questions et réponses contre la fiche.
- **Alternatives:** code seul (ne prouve pas que la phrase soutient l'affirmation) ; relecture seule (probabiliste, plus de tokens).
- **Why:** les deux contrôles attrapent des erreurs différentes, et la relecture coûte peu en sortie.

### AD-8 — Schémas en SVG restreint

- **Binds:** E02
- **Prevents:** des schémas limités à des boîtes reliées ; du code à ajouter pour un cours ; un style différent par schéma.
- **Rule:** un schéma porte un titre, l'idée à faire comprendre, un texte alternatif, les identifiants cités et un corps SVG.
  - Balises et attributs viennent d'une liste fermée, sans `script`, `style`, `foreignObject`, `image`, lien externe ni gestionnaire d'événement.
  - Le corps ne fixe ni couleur ni police : il emploie les classes d'une palette tirée des jetons d'AD-16. `wrapDiagram` ajoute la feuille de style, claire ou sombre.
  - L'interface l'affiche dans une balise `<img>`, où aucun script ne s'exécute.
  - La consigne fournit quelques modèles génériques (boucle causale, stocks et flux, courbe), sans obligation de les suivre et sans viser un cours précis.
  - E02 commence par produire un premier schéma réel.
- **Alternatives:** Mermaid (peu de tokens, mais surtout des boîtes et des flèches) ; kit de schémas déclaratif (rendu régulier, mais un type manquant oblige à coder, contre OKR-1).
- **Why:** le SVG dessine boucles causales, stocks et flux, courbes, frises et exemples chiffrés sans code par cours. Il coûte plus de tokens, comptés à part, et son placement est à vérifier (AD-9). À rouvrir si moins de 70 % des chapitres du cours test ont des schémas suffisants (OKR-4) : un kit pourrait alors s'ajouter.

### AD-9 — Schéma vérifié sur son rendu

- **Binds:** E02
- **Prevents:** un schéma valide en code, mais illisible ou faux à l'écran.
- **Rule:** `DiagramRenderer` pilote Edge par `playwright-core` et rend la sortie de `wrapDiagram`, comme l'interface.
  1. Le code contrôle la liste fermée, puis débordements et chevauchements de textes avec `getBBox`.
  2. Claude relit le PNG avec la fiche et les diapos citées, par oui ou non : idée montrée, liens et valeurs exacts, tout lisible, pas un simple réseau de mots.
  3. Un schéma refusé après les réparations n'est pas affiché et le support est `failed`. Les schémas acceptés ne sont alors écrits que s'il n'existe aucune version `ready` pour la fiche actuelle.
- **Alternatives:** relire le code SVG (ne voit pas les chevauchements) ; convertir sans navigateur (polices différentes de l'écran).
- **Why:** on vérifie l'image que l'étudiant verra. Edge est déjà installé.

### AD-10 — Comptage des tokens

- **Binds:** all
- **Prevents:** des scores non comparables ; des tentatives ratées oubliées.
- **Rule:** `ClaudeClient` enregistre pour chaque appel : support (ou `course` pour la détection), étape, modèle, effort, `output_tokens`, `thinking_tokens`, entrée, cache et durée. Un appel échoué sans compte rapporté vaut zéro, avec la marque `unknown`.
  - **Score OKR-2 d'un cours** = `output_tokens` de `quiz` et `cards` pour ses chapitres actuels. Par support, le compte va de la version `ready` précédente à l'actuelle : réflexion, relectures, réparations et échecs compris.
  - **Seuils** pour n chapitres, sans compter ceux dont la fiche prête ne contient que des Compléments (ils n'ont ni QCM ni cartes à produire, et les tokens déjà dépensés restent comptés) : Passable 39 500 × n / 4, Bon 34 000 × n / 4, Excellent 28 000 × n / 4. Le nombre de questions et de cartes s'affiche avec le score, à côté de la référence du cours test (74 et 142).
  - **Relevés à part**, hors score : `notes`, `diagrams`, la détection des chapitres et les tokens d'entrée.
  - **Détection** : comptée une fois par cours et tenue dans `course.status.json`. Le compte part du dernier découpage complet (première détection ou dernier `--resplit`), réparations et échecs compris, et ajoute chaque détection partielle. Un cours entièrement découpé par `revisio.json` compte zéro.
  - **OKR-1** : chaque exécution note l'empreinte git de `src/ui` et `src/format`, au début et à la fin ; deux empreintes égales le prouvent pour ce cours.
  - Un cours n'est comparé aux seuils qu'une fois les QCM et les cartes de tous ses chapitres générés, sans appel `unknown` parmi eux.
- **Alternatives:** fiches dans le score (l'étudiant a déjà ses fiches quand il demande l'application : les compter d'un seul côté fausse la comparaison) ; entrée plus sortie (la référence est mesurée en sortie) ; coût en dollars (sans objet sur abonnement) ; taille des fichiers (ignore réflexion et réparations).
- **Why:** `output_tokens` mesure ce que Claude écrit, réflexion comprise. La [référence](../prd-revisio-v1/prd-revisio-v1.md#référence-de-tokens-okr-2), environ 56 500 tokens, est la part comparable d'une application générée en une fois à partir des fiches : interface, cartes et QCM. Limite : le score prouve un gain sur les QCM et les cartes, pas sur un cours entier, fiches comprises.

### AD-11 — État par support, reprise sans doublon

- **Binds:** all
- **Prevents:** un support à moitié écrit ; un bon support perdu par une régénération ratée ; des tokens repayés.
- **Rule:** `<support>.status.json` décrit la dernière tentative : `ready` ou `failed`, raison, retraits, empreinte des entrées, tokens cumulés depuis la version `ready` précédente. Sans ce fichier, le support est « à générer ».
  - Le générateur écrit dans un fichier temporaire, puis le renomme.
  - Un échec ne supprime jamais la dernière version valide, affichée avec la marque « échec de la mise à jour ».
  - L'empreinte couvre celles des diapos du chapitre dans l'ordre, les notes rattachées, la langue, la consigne de l'étape, `formatVersion` et, pour les supports dérivés, la fiche (AD-6). Elle ignore le titre du chapitre, la position des diapos et le nom du fichier.
  - À empreinte égale, un support `ready` est ignoré, sauf avec `--force`, qui ne refait jamais le découpage.
  - Un verrou par cours refuse une seconde exécution simultanée.
- **Alternatives:** un état global par cours (cache l'échec partiel) ; une base de données (surdimensionnée).
- **Why:** couvre INV-10 et permet de reprendre après un quota atteint.

### AD-12 — Une notification par exécution en échec

- **Binds:** all
- **Prevents:** un échec découvert par hasard ; une rafale de messages.
- **Rule:** `Notifier` envoie une seule notification Windows à la fin d'une exécution interrompue ou qui compte un échec, détection comprise. Elle nomme le cours, le nombre de supports échoués et un éventuel découpage échoué, sans contenu du cours. Le terminal affiche le même bilan, signale une notification qui échoue, et la commande sort avec un code non nul. L'interface montre toujours l'état.
- **Alternatives:** paquet npm (dépendance) ; courriel (compte et secret) ; interface seule (contre INV-7).
- **Why:** PowerShell est présent sur Windows. Ce moyen reste **non vérifié** ; la première tâche qui le code doit le prouver.

### AD-13 — Aucun contenu de cours dans le dépôt

- **Binds:** all
- **Prevents:** la publication du travail des enseignants dans un dépôt public.
- **Rule:** `cours/`, `work/` et `content/` sont ignorés dans `revisio/.gitignore` ; un test le vérifie avec `git check-ignore`. Les tests utilisent un cours synthétique. Les maquettes et captures faites sur de vraies fiches restent dans `work/_design/` (AD-16).
- **Alternatives:** versionner `content/` (public) ; dépôt privé séparé (possible plus tard, sans changer le code).
- **Why:** les données générées citent le cours, donc INV-8 s'y étend. L'étudiant sauvegarde `content/`, ou le régénère.

### AD-14 — Claude propose les chapitres, le code les vérifie

- **Binds:** all
- **Prevents:** un chapitre par fichier imposé à un cours qui tient dans un seul diaporama ; des chapitres mélangés entre cours.
- **Rule:** un fichier peut contenir un chapitre, plusieurs, ou tout le cours. Claude détermine les chapitres d'après les titres et le contexte.
  - **Préparation, sans Claude :** chaque `.pptx` ou `.pdf` à la racine du dossier est un document, dans l'ordre naturel des noms. Un `.pptx` donne texte et notes par lecture du fichier, images par PowerPoint ; un `.pdf` donne texte et images par `unpdf`. Sans PowerPoint, la préparation s'arrête et demande un PDF.
  - **Détection, étape `chapters` :** un seul appel reçoit le plan des documents à découper (nom du fichier ; position, titre et début du texte de chaque diapo) et peut ouvrir le texte complet avec `Read`. Il rend, par chapitre, son document, sa première diapo et son titre. Un chapitre est une grande partie du cours, pas une diapo de titre ; dans le doute, Claude ne coupe pas.
  - **Contrôles du code :** chaque diapo appartient à un seul chapitre ; le premier chapitre commence à la première diapo du document, page de garde comprise ; les coupures sont croissantes et existent ; aucun titre n'est vide. Un défaut déclenche une réparation, 2 au plus, sans relecture par un second appel.
  - **Limite :** un chapitre ne traverse pas deux documents.
  - **`revisio.json`, facultatif, écrit par l'étudiant seul :** dans le dossier du cours, il fixe titre, langue (`fr` par défaut), titres et plages de diapos des chapitres. Il l'emporte sur Claude : un document dont il donne toutes les plages n'est pas envoyé à la détection.
  - **Notes de l'étudiant :** un fichier de `notes/` est rattaché au chapitre dont il porte l'identifiant, sinon aux chapitres du document de même nom, sinon à tout le cours.
  - **Interface :** les cours, puis les chapitres de chaque cours, dans l'ordre des documents puis des diapos. Aucune liste ne mélange plusieurs cours.
- **Alternatives:** un chapitre par fichier (faux pour un cours en un seul diaporama) ; règles sur les titres (seules 60 des 122 diapos du cours test en ont un) ; plages écrites par l'étudiant (travail manuel) ; un appel par fichier (chapitres moins réguliers).
- **Why:** la forme des fichiers varie d'un cours à l'autre, et l'essai retrouve les quatre mêmes chapitres en quatre fichiers ou en un seul.

### AD-15 — Découpage figé après la première détection

- **Binds:** all
- **Prevents:** un chapitre régénéré ou dupliqué parce qu'une coupure ou un titre a bougé ; des citations décalées par une diapo insérée.
- **Rule:** `course.json` enregistre documents, diapos et découpage accepté, avant toute génération de support. Les exécutions suivantes le relisent sans rappeler Claude, même si la consigne `chapters`, le modèle ou l'effort change.
  - **Identifiants :** le code attribue `<chapter-id>` une seule fois, d'après le premier titre : minuscules, sans accents, tirets, suffixe `-2` en cas de doublon. Il ne change plus. `<course-slug>` suit les mêmes règles à partir du nom du dossier ; deux dossiers qui donnent le même sont refusés. Aucune source n'est renommée.
  - **Diapos :** un identifiant stable et une empreinte du contenu (texte, notes, dessin), sans la position ni le numéro imprimé, qu'une insertion décalerait.
  - **Fichier modifié :** le code aligne l'ancienne et la nouvelle suite de diapos par leurs empreintes, sans changer l'ordre. Une diapo déplacée ou modifiée compte comme retirée puis ajoutée. **Une diapo inchangée garde son identifiant et son chapitre.**
  - **Fichier renommé :** il reste le même document s'il partage plus de la moitié de ses diapos avec un document disparu.

  | Diapos ajoutées | Effet | Appel à Claude |
  |---|---|---|
  | Entre deux diapos d'un même chapitre | Elles rejoignent ce chapitre | Non |
  | Au début ou à la fin d'un document, ou entre deux chapitres | Claude les rattache à un chapitre voisin ou sans diapo, ou crée un ou plusieurs chapitres | Oui, pour elles seules ; les chapitres existants servent de contexte et ne bougent pas |
  | Nouveau document | Découpé selon AD-14 | Oui, pour lui seul |

  - **Chapitre sans diapo :** marqué « retiré », absent de l'interface, nommé dans le terminal, fichiers conservés. Il revient sans régénération si les mêmes diapos reviennent.
  - **Redécouper :** seuls `--resplit` ou une modification de `revisio.json` déplacent une diapo inchangée. `--resplit` relance la détection sur tout le cours, sauf les plages de `revisio.json`. Chaque nouveau chapitre reprend l'identifiant de l'ancien avec lequel il partage le plus de diapos ; un identifiant ne sert qu'une fois. Les plages de `revisio.json` s'appliquent quand elles sont modifiées ; ensuite, le découpage suit le fichier comme ci-dessus.
  - **Contrôle avant de payer :** `--split-only` découpe, affiche les chapitres et leurs plages, puis s'arrête.
  - **Échec :** `course.status.json` décrit la dernière tentative et les documents en attente. Le dernier découpage valide reste en place ; seuls les chapitres des documents en attente ne sont pas générés. L'interface marque le cours « découpage échoué ».
- **Alternatives:** redétecter à chaque exécution (les titres varient) ; figer par numéros de diapos (faux dès une insertion) ; redécouper tout fichier modifié (déplace des chapitres révisés) ; identifiant tiré du titre courant ou du rang (change avec eux).
- **Why:** la stabilité vient de l'enregistrement, pas de Claude. Un cours complété ne régénère que les chapitres dont les diapos ont changé.

### AD-16 — Un design, une seule source de valeurs

- **Binds:** E05, puis E02, E03, E04
- **Prevents:** un style différent par écran ou par schéma ; du contenu de cours publié par une maquette ; des fiches régénérées pour un changement de style.
- **Rule:**
  - **`DESIGN.md`** fixe les règles visuelles et les valeurs, en clair et en sombre. Il est versionné dans `_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/`, sans contenu de cours : ses exemples sont synthétiques.
  - **Maquettes :** HTML, captures et essais vont dans `work/_design/`, hors git. Aucun `<course-slug>` ne contient de `_`, donc aucun cours ne peut prendre ce dossier. Aucun code n'est écrit avant le choix de l'étudiant (OQ-8).
  - **Jetons :** `src/format/design.ts` porte les valeurs de `DESIGN.md` (couleurs des deux thèmes, typographie, espacements, rayons, durées). Un test vérifie que les deux concordent. `src/ui` en fait des propriétés CSS ; `wrapDiagram` en tire la palette des schémas.
  - **Composants et mouvements :** ils vivent dans `src/ui` et n'emploient que ces propriétés. Aucune couleur, police ni durée n'est écrite ailleurs que dans `design.ts`.
  - **Données intactes :** le design ne change ni le format, ni `formatVersion`, ni les consignes ; les fiches restent `ready` (AD-11). Une couleur de chapitre vient de son rang, jamais de l'identité du cours (AD-3).
  - **Hors ligne :** une police ajoutée est un fichier libre et versionné, servi par `src/server` (AD-2).
- **Alternatives:** jetons dans `src/ui` seul (un SVG affiché par `<img>` ne reçoit pas le CSS de la page, et `src/generation` n'importe pas `src/ui` : la palette serait copiée) ; maquettes versionnées sur un cours synthétique (l'étudiant doit juger sur ses vraies fiches) ; bibliothèque de composants (dépendance de plus pour quelques écrans).
- **Why:** tient INV-13 et OKR-6 sans nouvelle dépendance entre modules. E02 à E04 reprennent le design au lieu d'en inventer un.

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
| Style | Propriétés CSS tirées de `src/format/design.ts` (AD-16) ; chaque écran existe en clair et en sombre |
| État de révision | `localStorage`, clé `revisio:<course>:<chapter>:<support>`, avec l'empreinte du support ; ignoré si elle ne correspond plus |
| Consignes | Un fichier versionné par étape dans `prompts/` ; tout changement modifie l'empreinte d'AD-11, sauf pour `chapters` (AD-15) |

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

**Alternatives écartées**

- **Python pour la génération**, comme les outils voisins du dépôt : le format serait défini deux fois.
- **JavaScript sans bibliothèque :** quatre interfaces à état, et React échappe le texte par défaut.
- **Next.js, Astro :** rendu serveur et routage inutiles pour un outil local.
- **ESLint et Prettier :** plusieurs outils au lieu d'un ; `typescript-eslint` 8.77.0 exige TypeScript `<6.1.0`.
- **pnpm :** npm est livré avec Node et il n'y a qu'un paquet.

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
    ├── _bmad-output/               documents, dont DESIGN.md (AD-16)
    ├── src/
    │   ├── format/                 schémas Zod, registre, jetons du design, wrapDiagram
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
    ├── work/                       hors git, textes, images, journaux ; maquettes dans _design/
    └── content/                    hors git, données au format fixe
        └── <course-slug>/
            ├── course.json         titre, langue, documents, diapos, chapitres
            ├── course.status.json  dernière détection, tokens
            ├── runs.json           empreintes git de src/ui et src/format par exécution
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
- `npm run test:e2e` compile, puis démarre le serveur sur le cours synthétique par `webServer` de Playwright. Il utilise Edge en local et Chromium en CI.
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

- Ce workflow n'a **pas encore tourné** : la première PR d'E01 le prouve. Il n'a aucun secret et n'appelle jamais Claude.
- **Ne pas le rendre obligatoire** dans la protection de branche : une PR sur un autre outil resterait bloquée. Vérifier que la CI est verte avant de fusionner une PR qui touche `revisio/`.
- La CI tourne sous Linux. Les adaptateurs PowerPoint, Edge et notification Windows ont un test d'intégration local, ignoré hors Windows, à lancer avant chaque PR qui les touche.

**Exploitation**

| Sujet | Règle |
|---|---|
| Environnements | Un seul : le poste de l'étudiant. Pas de déploiement. |
| Coût | Aucun paiement à l'usage : l'abonnement et ses quotas, avec les [plafonds](#ai-and-probabilistic-boundaries). |
| Sauvegarde | `cours/` appartient à l'étudiant. `content/` se régénère, au prix des tokens. |
| Données envoyées | Seul Claude reçoit le contenu des cours, par le compte de l'étudiant. Aucune télémétrie propre à Revisio. |
| Mise à jour de Claude Code | Un test local à la demande relance un appel court et vérifie `structured_output`, `usage` et le refus de lecture hors dossier. |

## Contract index

Ceux d'E01 existent ; les autres sont à créer par leur épique.

| Contrat | Épique | Chemin prévu |
|---|---|---|
| Élément, source et blocs communs | E01 | `src/format/element.ts` |
| Cours, documents, diapos, chapitres, état du découpage et d'un support | E01 | `src/format/course.ts`, `src/format/status.ts` |
| Registre des supports | E01 | `src/format/supports.ts` |
| Fiche | E01 | `src/format/notes.ts` |
| Règles visuelles | E05 | `_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md` |
| Jetons du design | E05 | `src/format/design.ts` |
| Schéma et `wrapDiagram` | E02 | `src/format/diagrams.ts` |
| QCM | E03 | `src/format/quiz.ts` |
| Cartes | E04 | `src/format/cards.ts` |

## Capability map

| Capacité | Épique | Emplacement | Décisions |
|---|---|---|---|
| CAP-1 — Dépôt et lecture | E01 | `generation/adapters`, `steps/chapters`, `checks`, `work/` | AD-13, AD-14, AD-15 |
| CAP-2 — Format et interface | E01, puis tous | `format`, `ui`, `server` | AD-2, AD-3, AD-4, AD-11, AD-12, AD-14 |
| CAP-3 — Fiche sourcée | E01 | `steps/notes`, `checks`, `ui/notes` | AD-5, AD-7 |
| CAP-4 — Schémas | E02 | `steps/diagrams`, `ui/diagrams` | AD-6, AD-8, AD-9, AD-16 |
| CAP-5 — QCM | E03 | `steps/quiz`, `ui/quiz` | AD-6, AD-7, AD-10, AD-16 |
| CAP-6 — Cartes | E04 | `steps/cards`, `ui/cards` | AD-6, AD-7, AD-10, AD-16 |
| CAP-7 — Mesure des tokens | E01 | `ClaudeClient`, `tokens.ts` | AD-10 |
| CAP-8 — Design commun | E05, puis E02 à E04 | `DESIGN.md`, `format/design.ts`, `ui` | AD-16 |

## Explicitly deferred decisions

| Décision | Qui | Quand la reprendre |
|---|---|---|
| Champs exacts des schémas, longueur des citations | E01 | Conception d'E01 |
| Modèle et effort par étape | E01 | Après la première fiche réelle : garder le réglage le moins coûteux qui tient 13/15 |
| Diapos envoyées en image : toutes, ou seulement celles qui ont un dessin | E01 | Même mesure, si les quotas gênent |
| Calcul exact de l'empreinte d'une diapo (`.pptx` et `.pdf`), longueur de l'extrait donné à la détection | E01 | Conception d'E01, avec un test d'insertion de diapo |
| Traitement d'un chapitre trop long en plusieurs appels, sans changer le découpage | E01 | Si le Livre 1 (44 diapos) échoue ou perd du contenu |
| Notes de l'étudiant en `.docx` | E01 | Dès qu'il en dépose ; `.md`, `.txt` et `.pdf` d'abord |
| Direction visuelle (OQ-8) | L'étudiant | Au début d'E05, sur deux maquettes, avant tout code |
| Thème choisi dans l'interface ou suivi du système, et où le garder | E05 | Conception d'E05 |
| Liste fermée des balises SVG, classes de la palette, police des schémas, grille de relecture | E02 | Conception d'E02, sur les jetons d'E05 |
| Règle de répétition des cartes | E04 | Conception d'E04 |
| Lancer une génération depuis l'interface | Après la v1 | Si le terminal gêne l'usage quotidien ; demandera une route `POST` protégée |
| Correction en direct par Claude | Vision | À l'ouverture de cet épique ; par le serveur local et `ClaudeClient` |

## Open questions

Aucune question d'architecture n'est ouverte. Restent à l'étudiant :

- OQ-4 (cours en anglais) et OQ-5 (langue dans `AGENTS.md`) : la langue par cours d'AD-14 permet les deux réponses.
- OQ-7 (coût des fiches hors de Revisio) : sans effet sur le score d'AD-10 ; à mesurer avant de juger un cours entier.
- OQ-8 (direction visuelle) : bloque le code d'E05, pas l'architecture.

**Risques suivis**

| Risque | Réponse |
|---|---|
| Les QCM et les cartes ont 8 500 tokens par chapitre pour atteindre Bon. À volume égal, le PRD les estime à environ 30 000 pour le cours test, relectures et réparations comprises : la marge est de 12 %. | Mesurer dès les premiers QCM ; baisser l'effort avant d'appauvrir le contenu |
| Les fiches sont le premier poste : environ 36 000 tokens par chapitre, hors objectif. | Une fiche `ready` n'est pas régénérée (AD-11) ; relevé à part (AD-10) ; OQ-7 |
| La référence d'OKR-2 repose sur une seule mesure, répartie selon les caractères de chaque bloc. | Entrée et sortie sont toutes deux enregistrées (AD-10) |
| E05, E02, E03 et E04 modifient `src/ui` entre deux exécutions sur le cours test : ses empreintes ne peuvent pas prouver OKR-1. | Lire OKR-1 sur des cours générés après le dernier épique |
| Anthropic peut changer le décompte de `claude -p` ou ses options. | Un seul module à modifier (AD-1) ; test local après mise à jour |
| Un premier découpage mauvais resterait figé. | `--split-only` le montre avant de payer ; `revisio.json` ou `--resplit` le corrigent sans changer les chapitres intacts |
| Un grand nombre d'images consomme le quota sans peser sur OKR-2. | Tokens d'entrée affichés ; choix des diapos reporté à E01 |

## Assumptions

- L'étudiant révise sur le poste Windows où il génère, sans usage sur téléphone (AD-2).
- Lancer la génération depuis un terminal convient en v1 (AD-1).
- PowerPoint et Edge restent installés sur ce poste (AD-9, AD-14).
- Aucun chapitre ne s'étale sur deux fichiers (AD-14).
- La génération suit la détection des chapitres sans attendre de validation (AD-14).
- Figer le découpage convient à l'étudiant (AD-15).
- Pour un autre cours, les seuils exacts sont ceux du cours test × chapitres / 4 ; le PRD donne 9 900 par chapitre, arrondi de 9 875 (AD-10).
- `DESIGN.md` se range avec les documents de l'initiative, car il sert à quatre épiques (AD-16).
- L'interdiction de publier les sources s'étend au contenu généré (AD-13).
- Les plafonds, le modèle et l'effort de départ sont des estimations à régler dans E01.
