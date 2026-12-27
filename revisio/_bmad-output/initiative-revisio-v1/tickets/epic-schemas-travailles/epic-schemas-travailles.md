---
type: epic
title: "Schémas travaillés"
parent: "initiative-revisio-v1"
covers: ["E02", "CAP-2", "CAP-4", "CAP-8"]
okrs: ["OKR-1", "OKR-4", "OKR-5", "OKR-6"]
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9", "INV-10", "INV-11", "INV-12", "INV-13"]
sources: ["_bmad-output/initiative-revisio-v1/initiative-revisio-v1.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
refined: true
risk: high
---

# Schémas travaillés

## Description

Les fiches gagnent des schémas qui montrent le processus, le mécanisme ou l'exemple du chapitre, vérifiés avant affichage. S'appuie sur le socle et la fiche vérifiée d'E01, et sur le design d'E05.

## Outcome

Les fiches gagnent des schémas vérifiés qui montrent le processus, le mécanisme ou l'exemple du chapitre.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Epics |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-4 | Schémas suffisants : Chapitres dont l'utilisateur juge les schémas suffisants (grille oui/non) | ASCII, insuffisant | 70 % | 90 % | 100 % | Jugement de l'utilisateur, à chaque chapitre. | E02 |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |
| OKR-6 | Interface agréable : Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

## Requirements

- **E02-REQ-01 (OKR-1) — Commande:** WHEN `generate` a traité les fiches, Revisio shall générer les schémas de chaque chapitre dont la fiche est `ready`.
- **E02-REQ-02 — Schémas seuls:** WHEN `--support diagrams` est donné, Revisio shall générer les seuls schémas, sans appel pour les fiches.
- **E02-REQ-03 — Fiches intactes:** Revisio shall laisser inchangés les consignes, le format et l'empreinte des fiches, qui restent `ready`.
- **E02-REQ-04 — Entrée:** L'étape `diagrams` shall envoyer à Claude la fiche vérifiée et les seules images des diapos qu'elle cite.
- **E02-REQ-05 — Contenu:** Chaque schéma shall porter un titre, une idée, un texte alternatif, des identifiants d'éléments et un corps SVG.
- **E02-REQ-06 — Nombre:** L'étape `diagrams` shall retenir de 1 à `maxDiagrams` schémas par chapitre, 3 par défaut.
- **E02-REQ-07 — Citations:** IF un schéma cite un identifiant absent ou un complément, THEN Revisio shall le refuser.
- **E02-REQ-08 — SVG restreint:** IF un corps SVG emploie une balise, un attribut, une couleur ou une police hors liste, THEN Revisio shall le refuser.
- **E02-REQ-09 — Habillage:** `wrapDiagram` shall colorer chaque schéma avec la teinte de son chapitre, en clair et en sombre.
- **E02-REQ-10 — Rendu:** IF, au rendu dans Edge, un texte déborde ou en chevauche un autre, THEN Revisio shall refuser le schéma.
- **E02-REQ-11 — Relecture:** Un appel neuf shall juger chaque image par oui ou non : idée montrée, exactitude, lisibilité, plus qu'un réseau de mots.
- **E02-REQ-12 — Réparation:** WHEN un schéma est refusé, Revisio shall faire réécrire ce seul schéma, `maxRepairs` fois au plus.
- **E02-REQ-13 — Refus:** IF un schéma reste refusé, THEN Revisio shall marquer le support `failed` sans publier ce schéma.
- **E02-REQ-14 — Reprise:** WHILE l'empreinte d'un support `ready` est inchangée, Revisio shall ne pas le régénérer sans `--force`.
- **E02-REQ-15 — Tokens:** Revisio shall enregistrer chaque appel des schémas sous `diagrams`, hors du score d'OKR-2.
- **E02-REQ-16 — Échec signalé:** IF des schémas échouent, THEN Revisio shall les compter dans la notification de l'exécution.
- **E02-REQ-17 (OKR-5) — Place:** L'interface shall afficher chaque schéma dans la fiche, après le dernier élément qu'il cite.
- **E02-REQ-18 — Légende:** L'interface shall afficher avec chaque schéma son titre et les sources des éléments cités.
- **E02-REQ-19 — Correction:** WHERE un schéma cite une correction, l'interface shall afficher la mention « Correction » avec ce schéma.
- **E02-REQ-20 — Périmé:** IF la fiche affichée diffère de celle des schémas, THEN l'interface shall n'en afficher aucun.
- **E02-REQ-21 — État:** L'interface shall afficher l'état des schémas de chaque chapitre sans bloquer la lecture de la fiche.
- **E02-REQ-22 — Largeur et lecteurs:** L'interface shall ajuster chaque schéma à la largeur de lecture, avec son texte alternatif.
- **E02-REQ-23 (OKR-4, OKR-6) — Jugement:** WHEN les schémas du cours test existent, l'étudiant shall les juger par chapitre et remplir la grille d'OKR-6.
- **E02-REQ-24 — Gras dans un mot:** WHEN un texte contient `**C**omprendre`, l'interface shall afficher « C » en gras, sans astérisques.
- **E02-REQ-25 — Styles par écran:** L'interface shall tenir ses styles dans un fichier par écran, avec un rendu inchangé.

## Invariants

INV-1 à INV-13 de [l'initiative](../../initiative-revisio-v1.md) s'appliquent.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Le gras dans un mot s'affiche, et les styles sont rangés par écran | E02-REQ-24, E02-REQ-25 | INV-5, INV-13 | OKR-5, OKR-6 |
| **2** | La commande generate écrit les schémas d'un chapitre, contrôlés par le code | E02-REQ-01, E02-REQ-02, E02-REQ-03, E02-REQ-04, E02-REQ-05, E02-REQ-06, E02-REQ-07, E02-REQ-08, E02-REQ-09, E02-REQ-14, E02-REQ-15, E02-REQ-16 | INV-1, INV-2, INV-4, INV-5, INV-6, INV-7, INV-8, INV-9, INV-10, INV-11 | OKR-1, OKR-4 |
| **3** | Chaque schéma est vérifié sur son rendu avant d'être publié | E02-REQ-10, E02-REQ-11, E02-REQ-12, E02-REQ-13 | INV-1, INV-7, INV-9, INV-10 | OKR-4 |
| **4** | L'étudiant voit les schémas dans la fiche | E02-REQ-17, E02-REQ-18, E02-REQ-19, E02-REQ-20, E02-REQ-21, E02-REQ-22 | INV-2, INV-3, INV-4, INV-5, INV-10, INV-12, INV-13 | OKR-4, OKR-5, OKR-6 |
| **5** | L'étudiant génère les schémas du cours test et les juge | E02-REQ-23 | INV-1, INV-2, INV-8, INV-13 | OKR-4, OKR-5, OKR-6 |

## Done when

- L'étudiant juge les schémas suffisants sur au moins 70 % des chapitres du cours test (OKR-4).
- Aucun schéma refusé par la vérification n'est affiché.
- Chaque écran livré obtient quatre oui à la grille d'OKR-6, en thème clair et en thème sombre (INV-13).

## Boundaries

- Non-goal : Fiche, format commun et interface de navigation (E01).
- Non-goal : Choix du design (E05).
- Non-goal : QCM (E03).
- Non-goal : Cartes mémoire (E04).

## References

- parent — _bmad-output/initiative-revisio-v1/initiative-revisio-v1.md, section Capabilities
- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, section E02
- design — _bmad-output/initiative-revisio-v1/ux-system-revisio-v1/DESIGN.md
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md (AD-4, AD-6, AD-8, AD-9, AD-16)

## Notes

- Saved: contre-exemple : le schéma de disponibilité en ASCII du partiel blanc.
- Saved: pas des concepts reliés par des flèches.
- Decision: 2026-12-27, pas de PRD d'épique : le PRD, AD-6, AD-8, AD-9 et `DESIGN.md` fixent le comportement.
- Decision: 2026-12-27, pas de passe UX ni d'architecture d'épique : le bloc de schéma reprend les jetons d'E05 ; les points reportés par l'architecture (liste SVG, palette, police, grille) se règlent dans les stories 2 et 3.
- Decision: 2026-12-27, cinq stories dans l'ordre : correctifs de la rétrospective E05 (gras, `app.css`), écriture contrôlée par le code, vérification sur le rendu, affichage, vraie génération. La génération est coupée en deux pour tenir dans une session chacune.
- Decision: 2026-12-27, le premier schéma réel demandé par AD-8 est la première étape de la story 5 (un seul chapitre), après le code testé sur données synthétiques : la vraie génération et le jugement restent ensemble, à la fin.
- Decision: 2026-12-27, 1 à 3 schémas par chapitre (`maxDiagrams`), pour tenir les tokens ; relevable sans changer le format.
- Decision: 2026-12-27, un schéma s'affiche dans la section, après le dernier élément qu'il cite, dans la teinte du chapitre ; il ne cite jamais un complément (INV-3).
- Decision: 2026-12-27, aucune story ne modifie les consignes, le format ni l'empreinte des fiches : les fiches existantes ne sont jamais régénérées.
