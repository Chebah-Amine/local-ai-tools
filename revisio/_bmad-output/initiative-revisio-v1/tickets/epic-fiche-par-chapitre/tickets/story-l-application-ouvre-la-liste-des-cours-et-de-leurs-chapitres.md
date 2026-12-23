---
id: 10
type: story
title: "L'application ouvre la liste des cours et de leurs chapitres"
parent: "epic-fiche-par-chapitre"
covers: ["E01-REQ-21", "E01-REQ-22", "E01-REQ-24"]
okrs: ["OKR-1", "OKR-5"]
invariants: ["INV-5", "INV-10", "INV-12"]
context: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
after: [9]
refined: true
hitl: false
risk: medium
---

# L'application ouvre la liste des cours et de leurs chapitres

## Description

L'étudiant ouvre Revisio d'un double-clic et parcourt ses cours, leurs chapitres et l'état de chaque support.

## Requirements

- **E01-REQ-21 — Serveur:** WHEN `npm start` tourne, le serveur shall servir `dist/` et `content/` sur `127.0.0.1:4317`.
- **E01-REQ-21 — Méthodes:** IF la méthode n'est ni `GET` ni `HEAD`, THEN le serveur shall refuser la requête.
- **E01-REQ-21 — Chemins:** IF un chemin sort de `dist/` ou `content/`, THEN le serveur shall le refuser.
- **E01-REQ-21 — Hôte:** IF l'en-tête `Host` n'est ni `127.0.0.1:4317` ni `localhost:4317`, THEN le serveur shall refuser.
- **E01-REQ-21 — Double-clic:** WHEN l'étudiant lance `revisio.bat`, Revisio shall démarrer le serveur et ouvrir `http://127.0.0.1:4317`.
- **E01-REQ-22 — Navigation:** L'interface shall lister les cours, puis les chapitres d'un seul cours, dans l'ordre des documents et diapos.
- **E01-REQ-22 — État:** L'interface shall afficher pour chaque chapitre : à générer, prêt, échoué ou « échec de la mise à jour ».
- **E01-REQ-22 — Découpage échoué:** IF `course.status.json` porte un échec, THEN l'interface shall marquer le cours « découpage échoué ».
- **E01-REQ-22 — Retiré:** IF un chapitre est retiré, THEN l'interface shall ne pas l'afficher.
- **E01-REQ-24 — Version inconnue:** IF une `formatVersion` est inconnue, THEN l'interface shall afficher « à régénérer » sans planter.
- **E01-REQ-22 — Hors ligne:** L'interface shall ne faire aucune requête vers Internet.

## Invariants & Boundaries

- Binding invariants: `INV-5`, `INV-10`, `INV-12`
- Must not change: Le format écrit par la génération et le filtre d'imports.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E01-REQ-21 | `GET /content/../package.json`, `POST /`, `Host` étranger | Requêtes refusées | Tests Vitest |
| E01-REQ-22 | Deux cours synthétiques, un support échoué | Chapitres séparés par cours, échec marqué | Parcours Playwright |
| E01-REQ-24 | `formatVersion` 999 | « à régénérer » | Parcours Playwright |

Verify: Double-cliquer sur `revisio.bat`, ouvrir un cours et voir ses chapitres avec leur état.

## References

- parent — _bmad-output/initiative-revisio-v1/tickets/epic-fiche-par-chapitre/epic-fiche-par-chapitre.md, section Requirements
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-2, AD-3, AD-4, AD-11, AD-14)

## Notes

- Decision: (2026-12-22) Pas d'épique UX : usage personnel, l'interface suit ces critères.
- Assumption: `npm run test:e2e` sert le cours synthétique ; `npm run dev` relaie `content/` vers le serveur.
- Le nombre de retraits est dans notes.status.json (removals), qui décrit la dernière tentative : après un échec, il ne vaut pas pour la fiche encore publiée. Prévoir comment l'interface garde le nombre de la fiche affichée.
