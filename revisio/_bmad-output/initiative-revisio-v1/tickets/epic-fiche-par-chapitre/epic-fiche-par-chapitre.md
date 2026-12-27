---
type: epic
title: "Fiche par chapitre"
parent: "initiative-revisio-v1"
covers: ["E01", "CAP-1", "CAP-2", "CAP-3", "CAP-7"]
okrs: ["OKR-1", "OKR-2", "OKR-3", "OKR-5"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: true
risk: high
---

# Fiche par chapitre

## Description

L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune. L'épique porte le socle : format fixe, dépôt du cours, interface commune, mesure des tokens. Les quatre autres épiques s'appuient sur ce socle et sur la fiche vérifiée.

## Outcome

L'étudiant dépose un cours et révise une fiche sourcée par chapitre dans l'interface commune.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens de sortie pour générer les QCM et les cartes d'un cours, à partir de ses fiches | ~56 500 (part comparable de l'application générée en une fois) | −30 % (≤ 39 500) | −40 % (≤ 34 000) | −50 % (≤ 28 000) | Réflexion, relectures, réparations et échecs compris. Seuils du cours test (4 chapitres) ; pour un autre cours, au prorata : 9 900, 8 500 et 7 000 par chapitre. Lu à chaque cours, une fois ses QCM et ses cartes générés. | E03, E04 (mesure : E01) |
| OKR-3 | Sources exactes : Sur 15 affirmations tirées au hasard dans une fiche, celles dont la source citée dit bien ce qui est affirmé | Erreurs constatées (Henderson et Venkatraman) | 13/15 | 15/15 | 15/15 sur chaque fiche de chaque cours | Tirage et contrôle par l'utilisateur, à chaque fiche. | E01 |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |

## Invariants

INV-1 à INV-12 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Done when

- Le cours de dynamique des systèmes donne une fiche par chapitre dans l'interface, regroupée sous son cours (INV-11, INV-12).
- Au moins 13 affirmations sur 15 tirées au hasard dans chaque fiche citent une source exacte (OKR-3).
- Un support échoué est marqué dans l'interface et notifié par Windows (INV-7, INV-10).
- `npm run tokens` affiche les tokens d'un cours, avec et sans schémas ; E01 porte la mesure d'OKR-2, sans seuil.

## Requirements

### Socle et CI

- **E01-REQ-01:** WHEN une pull request touche Revisio, la CI shall exécuter typecheck, lint, tests, build, audit et parcours.
- **E01-REQ-02:** Revisio shall garder `cours/`, `work/` et `content/` hors de git.

### Dépôt et préparation

- **E01-REQ-03:** WHEN l'étudiant lance `generate`, Revisio shall extraire de chaque `.pptx` du cours le texte, les notes et les images.
- **E01-REQ-04:** WHEN l'étudiant lance `generate`, Revisio shall extraire de chaque `.pdf` du cours le texte et les images.
- **E01-REQ-05:** IF PowerPoint est absent pour un `.pptx`, THEN Revisio shall arrêter la préparation et demander un PDF.

### Chapitres

- **E01-REQ-06:** WHEN un document n'est pas découpé, Revisio shall faire proposer ses chapitres par Claude et vérifier la proposition par code.
- **E01-REQ-07:** WHERE `revisio.json` existe, Revisio shall appliquer ses titres, sa langue et ses plages de diapos.
- **E01-REQ-08:** WHEN le découpage est accepté, Revisio shall le figer dans `course.json` avec des identifiants stables.
- **E01-REQ-09:** WHEN les fichiers d'un cours changent, Revisio shall garder l'identifiant et le chapitre de chaque diapo inchangée.
- **E01-REQ-10:** IF le découpage échoue, THEN Revisio shall garder le dernier découpage valide et marquer le cours en échec.

### Claude et échecs

- **E01-REQ-11:** Revisio shall appeler Claude uniquement par `claude -p` sur l'abonnement, sans accès en écriture ni réseau.
- **E01-REQ-12:** IF une exécution est interrompue ou compte un échec, THEN Revisio shall envoyer une seule notification Windows.

### Fiche

- **E01-REQ-13:** WHEN un chapitre est généré, Revisio shall écrire sa fiche au format fixe, avec la source de chaque élément du cours.
- **E01-REQ-14:** Revisio shall distinguer les éléments du cours, les Compléments et les Corrections avec leur raison.
- **E01-REQ-15:** IF une citation est absente de l'emplacement cité, THEN Revisio shall traiter l'élément comme en défaut (OKR-3).
- **E01-REQ-16:** WHEN une fiche passe les contrôles du code, Revisio shall la faire relire par un appel Claude neuf.
- **E01-REQ-17:** IF un élément reste en défaut après les réparations, THEN Revisio shall le retirer et compter le retrait.

### État et reprise

- **E01-REQ-18:** Revisio shall tenir un état par support et ne jamais perdre la dernière version valide.
- **E01-REQ-19:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer, sauf avec `--force`.
- **E01-REQ-20:** IF une seconde exécution vise le même cours, THEN Revisio shall la refuser.

### Interface

- **E01-REQ-21:** Revisio shall servir l'interface et `content/` en lecture seule sur `127.0.0.1:4317`.
- **E01-REQ-22:** Revisio shall afficher les cours, puis les chapitres de chaque cours, avec l'état de chaque support.
- **E01-REQ-23:** WHEN l'étudiant ouvre un chapitre, Revisio shall afficher sa fiche avec les sources, les Compléments à part et les Corrections (OKR-5).
- **E01-REQ-24:** IF un fichier de `content/` a une `formatVersion` inconnue, THEN Revisio shall afficher « à régénérer ».

### Mesure

- **E01-REQ-25:** WHEN Revisio appelle Claude, Revisio shall enregistrer les tokens de l'appel par support et par étape (OKR-2).
- **E01-REQ-26:** WHEN l'étudiant lance `npm run tokens`, Revisio shall afficher le score du cours avec et sans schémas (OKR-2).
- **E01-REQ-27:** Revisio shall noter l'empreinte git de `src/ui` et `src/format` au début et à la fin de chaque exécution (OKR-1).

## Boundaries

- Non-goal : Schémas (E02).
- Non-goal : QCM (E03).
- Non-goal : Cartes mémoire (E04).
- Non-goal : Design de l'interface (E05).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E01
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-1 à AD-5, AD-7, AD-10 à AD-15)

## Notes

- Saved: porte le socle : format fixe, dépôt du cours, interface commune.
- Saved: détermination des chapitres et découpage stable (INV-11, INV-12).
- Saved: notification d'échec et marquage du support échoué (INV-7, INV-10).
- Decision: (2026-12-22) Pas de PRD d'épique : le PRD, l'architecture et les notes sauvegardées fixent le comportement. Les `E01-REQ-xx` en dérivent.
- Decision: (2026-12-22) Pas d'`arch-epic` ni d'UX d'épique : la spine couvre les contrats ; usage personnel.
- Decision: (2026-12-22) Douze stories petites et testables seules, au lieu de 1 à 3 grosses : demandé pour la construction autonome.
- Decision: (2026-12-22) La story 1 ne porte que le squelette et la CI (demande de l'utilisateur) ; les autres la suivent.
- Decision: (2026-12-22) La notification (4) vient avant le découpage : l'architecture demande de la prouver au début d'E01.
- Decision: (2026-12-22) Ordre en une seule file (`after` sur la story précédente) : les stories partagent code, `package.json` et configuration.
- Decision: (2026-12-22) Le contrôle humain du cours test est dans la story 12 (`hitl`), sans story de mise en service.
- Source conflict: E01-REQ-26 et la story 1.12 affichent un score avec et sans schémas, fiches comprises, comparé à 42 000 ; OKR-2 et AD-10 comptent les QCM et les cartes seuls. E03 met le code au score d'AD-10.
