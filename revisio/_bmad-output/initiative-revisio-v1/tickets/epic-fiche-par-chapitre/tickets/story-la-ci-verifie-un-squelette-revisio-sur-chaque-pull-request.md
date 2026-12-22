---
id: 1
type: story
title: "La CI vérifie un squelette Revisio sur chaque pull request"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-01", "E01-REQ-02"]
okrs: []
invariants: ["INV-5", "INV-8"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: []
refined: true
hitl: false
risk: medium
---

# La CI vérifie un squelette Revisio sur chaque pull request

## Description

Le paquet Revisio existe avec ses commandes et une page d'accueil, et le workflow `revisio` les vérifie sur chaque pull request.

## Requirements

- **E01-REQ-01 — Déclencheur:** WHEN une pull request modifie `revisio/**` ou le workflow, la CI shall lancer le workflow `revisio`.
- **E01-REQ-01 — Job check:** WHEN le job `check` tourne, la CI shall lancer `npm ci`, typecheck, lint, test, build puis `npm audit --audit-level=high`.
- **E01-REQ-01 — Job e2e:** WHEN le job `e2e` tourne, la CI shall lancer `npm run test:e2e` avec Chromium.
- **E01-REQ-01 — Commandes:** `package.json` shall définir les scripts `build`, `typecheck`, `lint`, `format`, `test`, `test:e2e` et `dev`.
- **E01-REQ-01 — Versions:** `package-lock.json` shall figer les versions de la section Stack de l'architecture.
- **E01-REQ-01 — Page:** WHEN le parcours ouvre l'interface compilée, l'interface shall afficher le titre « Revisio » en français.
- **E01-REQ-01 — Frontières:** IF `src/ui`, `src/server` ou `src/generation` importent un autre module que `src/format`, THEN `npm run lint` shall échouer.
- **E01-REQ-01 — Format isolé:** IF `src/format` importe l'un des trois autres modules, THEN `npm run lint` shall échouer.
- **E01-REQ-02 — Hors git:** `revisio/.gitignore` shall ignorer `cours/`, `work/` et `content/`.
- **E01-REQ-02 — Contrôle:** IF l'un de ces dossiers n'est plus ignoré, THEN un test utilisant `git check-ignore` shall échouer.
- **E01-REQ-01 — Consignes:** `AGENTS.md` shall ne plus contenir le paragraphe « No `package.json` yet ».

## Invariants & Boundaries

- Binding invariants: `INV-5`, `INV-8`
- Must not change: Les autres outils du dépôt et leurs fichiers.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-01 | Depuis `revisio/`, lancer `npm ci` puis chaque script | Toutes les commandes sortent avec le code 0 | CLI |
| E01-REQ-01 | Ajouter un import de `src/ui` vers `src/server` | `npm run lint` échoue | Essai manuel, puis annulé |
| E01-REQ-02 | `git check-ignore cours/x work/x content/x` | Les trois chemins sont ignorés | Test Vitest |
| E01-REQ-01 | Lire `.github/workflows/revisio.yml` | Identique au YAML de l'architecture | Revue |

Verify: Les commandes passent en local ; sur la pull request de l'épique, les jobs `check` et `e2e` sont verts.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-3, AD-13, Stack, Structural seed and operations)

## Notes

- Decision: (2026-12-22) Le filtre `paths` de l'architecture est gardé : « chaque pull request » vise celles qui touchent Revisio ; le workflow reste non obligatoire.
- Assumption: la CI ne peut être observée qu'à l'ouverture de la pull request ; le constructeur ne pousse pas.
