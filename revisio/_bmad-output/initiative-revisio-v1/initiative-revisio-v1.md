---
type: initiative
title: "Revisio v1"
okrs: ["OKR-1", "OKR-2", "OKR-3", "OKR-4", "OKR-5", "OKR-6"]
sources: ["_bmad-output/initiative-revisio-v1/brief-revisio/brief-revisio.md", "_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md"]
companions: ["_bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md", "_bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md"]
risk: high
---

# Revisio v1

## Description

L'étudiant de master génère les supports de révision de ses cours et les révise dans une interface écrite une fois ; Claude ne produit que le contenu, dans un format fixe, sur l'abonnement. L'interface est simple, belle, cohérente et dynamique. Voir le [PRD](prd-revisio-v1/prd-revisio-v1.md).

## Outcome

L'étudiant révise plusieurs cours dans une seule application, agréable à relire, avant les examens de début février 2027 ; les QCM et les cartes d'un cours coûtent au moins 30 % de tokens de sortie en moins (OKR-2).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Interface intacte : Cours dont tous les supports v1 sont produits sans modifier le code de l'interface | 0 | 2 cours | 3 cours de types différents (qualitatif, calcul, modélisation) | Tous les cours du semestre | Le code de l'interface est versionné (les cours ne le sont pas) : aucun commit sur ce code entre le début et la fin de la génération d'un cours. Lu après chaque cours. | E01–E04 |
| OKR-2 | Moins de tokens : Tokens de sortie pour générer les QCM et les cartes d'un cours, à partir de ses fiches | ~56 500 (part comparable de l'application générée en une fois) | −30 % (≤ 39 500) | −40 % (≤ 34 000) | −50 % (≤ 28 000) | Réflexion, relectures, réparations et échecs compris. Seuils du cours test (4 chapitres) ; pour un autre cours, au prorata : 9 900, 8 500 et 7 000 par chapitre. Lu à chaque cours, une fois ses QCM et ses cartes générés. | E03, E04 (mesure : E01) |
| OKR-3 | Sources exactes : Sur 15 affirmations tirées au hasard dans une fiche, celles dont la source citée dit bien ce qui est affirmé | Erreurs constatées (Henderson et Venkatraman) | 13/15 | 15/15 | 15/15 sur chaque fiche de chaque cours | Tirage et contrôle par l'utilisateur, à chaque fiche. | E01 |
| OKR-4 | Schémas suffisants : Chapitres dont l'utilisateur juge les schémas suffisants (grille oui/non) | ASCII, insuffisant | 70 % | 90 % | 100 % | Jugement de l'utilisateur, à chaque chapitre. | E02 |
| OKR-5 | Révision autonome : Chapitres révisés entièrement dans Revisio, sans Claude ni diapos | 0 | 1 chapitre | Tout le cours de dynamique des systèmes | Tous les cours révisés pour les examens de février 2027 | Constat de l'utilisateur, à chaque chapitre. | E01–E05 |
| OKR-6 | Interface agréable : Écrans que l'utilisateur juge agréables à relire, cohérents entre eux, modernes et dynamiques (quatre oui sur quatre) | Mise en page minimale, sans design | Tous les écrans d'E01 : cours, chapitres, fiche | Tous les écrans de la v1 | L'utilisateur préfère réviser dans Revisio que dans « Révisions Archi Tech » | Grille oui/non par écran, en thème clair et en thème sombre, remplie par l'utilisateur sur de vraies fiches, à la fin de chaque épique qui livre un écran. | E05, puis E02–E04 |

- Contre-mesure : OKR-3 et OKR-4 gardent OKR-2 honnête ; une baisse de tokens obtenue en appauvrissant le contenu ne compte pas.
- Le nombre de cartes et de questions est relevé avec OKR-2 (référence du cours test : 142 cartes, 74 questions).
- Les tokens des fiches, de la détection des chapitres et des schémas sont relevés à part, à chaque cours.

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Dépôt et lecture d'un cours : sources (PDF, diapos, notes) lues, chapitres déterminés par Claude d'après les titres et le contexte | E01 | OKR-1 |
| CAP-2 | Format fixe et interface commune : navigation par cours, puis par chapitre, état des supports, notification d'échec | E01 (socle), E02–E04 (y ajoutent leur type) | OKR-1 |
| CAP-3 | Fiche détaillée sourcée | E01 | OKR-3, OKR-5 |
| CAP-4 | Schémas travaillés et vérifiés | E02 | OKR-4, OKR-5 |
| CAP-5 | QCM sourcés | E03 | OKR-2, OKR-5 |
| CAP-6 | Cartes mémoire sourcées | E04 | OKR-2, OKR-5 |
| CAP-7 | Mesure des tokens par génération : par support, comparée à la référence d'OKR-2 | E01 | OKR-2 |
| CAP-8 | Design agréable et commun : règles visuelles choisies par l'étudiant, appliquées à tous les écrans | E05, puis E02–E04 (l'appliquent à leurs écrans) | OKR-5, OKR-6 |
| E01 | Fiche par chapitre : déposer un cours et réviser une fiche sourcée par chapitre | epic-fiche-par-chapitre | OKR-1, OKR-2, OKR-3, OKR-5 |
| E05 | Design de l'interface : réviser les fiches dans une interface simple, belle et dynamique | epic-design-interface | OKR-5, OKR-6 |
| E02 | Schémas travaillés : des schémas vérifiés dans les fiches | epic-schemas-travailles | OKR-1, OKR-4, OKR-5, OKR-6 |
| E03 | QCM : s'entraîner sur des QCM sourcés par chapitre | epic-qcm | OKR-1, OKR-2, OKR-5, OKR-6 |
| E04 | Cartes mémoire : réviser des cartes sourcées par chapitre | epic-cartes-memoire | OKR-1, OKR-2, OKR-5, OKR-6 |

## Invariants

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

## Done when

- Deux cours ou plus ont tous leurs supports v1 sans commit sur le code de l'interface (OKR-1, INV-5).
- Les tokens de sortie des QCM et des cartes du cours test sont au plus de 39 500 (OKR-2).
- Chaque fiche a au moins 13 affirmations sur 15 à source exacte (OKR-3, INV-2).
- L'étudiant juge les schémas suffisants sur au moins 70 % des chapitres (OKR-4).
- L'étudiant a révisé au moins un chapitre entièrement dans Revisio, sans Claude ni diapos (OKR-5).
- Chaque écran d'E01 obtient quatre oui à la grille d'OKR-6, en thème clair et en thème sombre (INV-13).

## Boundaries

- Non-goal : exercices générés, correction en direct par Claude, partiel blanc, TD et études de cas, partage avec d'autres étudiants.
- Touch point : Claude Code sur l'abonnement de l'étudiant — génération des supports ; owner : E01.
- Touch point : PowerPoint installé — image des diapos ; owner : E01.
- Touch point : notification Windows — échec d'une génération ; owner : E01.
- Touch point : dossier `cours/` — sources déposées par l'étudiant, lues seulement ; owner : E01.
- Touch point : dépôt git public et CI GitHub — code seul, jamais les sources ; owner : E01.
- Touch point : Edge installé — rendu des schémas ; owner : E02.
- Touch point : maquettes sur les vraies fiches, hors du dépôt git ; owner : E05.

## References

- prd — _bmad-output/initiative-revisio-v1/prd-revisio-v1/prd-revisio-v1.md, sections Capabilities Matrix et Epic map
- architecture — _bmad-output/initiative-revisio-v1/arch-spine-revisio-v1/arch-spine-revisio-v1.md
- brief — _bmad-output/initiative-revisio-v1/brief-revisio/brief-revisio.md

## Notes

- Decision: (2026-12-27) Découpage repris de l'Epic map du PRD 1.7.0. Ordre de livraison : E01, E05, E02, E03, E04. E05 attend E01 ; E02, E03 et E04 attendent E01 et E05. Chacun des trois ajoute une entrée au registre des supports (AD-4) : les construire l'un après l'autre.
- Assumption: les OKR de chaque épique suivent la colonne « Épiques » du tableau des OKR et les « Fait bouger » de l'Epic map.
- Source conflict: INV-6 écrit un support dans la langue de son cours ; `AGENTS.md` impose le français (OQ-5 du PRD). Sans effet sur un cours en français.
- Open question: OQ-4, cours en anglais : supports gardés en anglais ou traduits ; l'étudiant, avant le premier cours en anglais.
- Open question: OQ-5, aligner la règle de langue d'`AGENTS.md` sur INV-6 ; l'étudiant.
- Parked: OQ-6, traçabilité des concurrents, seulement si Revisio sort de l'usage personnel.
- Open question: OQ-7, coût des fiches hors de Revisio ; l'étudiant, avant de juger OKR-2 sur un cours entier.
- Open question: OQ-8, direction visuelle ; l'étudiant, au début d'E05, avant tout code.
