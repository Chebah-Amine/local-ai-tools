# Directions visuelles (OQ-8)

Notes de travail pour le choix de l'étudiant. `DESIGN.md` sera écrit à partir de la direction choisie (AD-16). Aucun contenu de cours ici : les maquettes, faites sur de vraies fiches, sont dans `work/_design/`, hors git.

## Maquettes

- `work/_design/index.html` présente les deux directions ; `direction-a.html` et `direction-b.html` s'ouvrent depuis le disque, sans réseau.
- `node work/_design/src/build.mjs` les reconstruit depuis `content/`, avec les chargeurs de `src/ui`.
- `shots.mjs <dossier>` et `check.mjs <dossier>`, dans le même dossier, vérifient débordements, réseau, navigation et contraste.

## Les deux directions

| | A. Le livre annoté | B. Pas à pas |
|---|---|---|
| Lecture | Chapitre entier, en continu | Une section par écran |
| Polices | Literata (cours), Instrument Sans (interface et ajouts) | Atkinson Hyperlegible Next partout |
| Texte de la fiche | 19 px, interligne 1,68, colonne de 650 px | 19 px, interligne 1,62, colonne de 760 px |
| Couleur du chapitre | Encre : titres, puces, repères | Aplat vif sous un texte noir |
| Sources | Dans la marge, en face du passage | En étiquettes sous le passage |
| Complément | Fond bleu, sans empattements | Contour en tirets |
| Correction | Énoncé du cours, puis correction sur fond orangé | Énoncé et correction côte à côte |
| Mouvement | Repère du sommaire et avancée de lecture | Glissement entre sections, barre d'étapes |
| Téléphone | Sources sous le texte, sommaire en tiroir | Barre précédent, sommaire, suivant |
| Limite | Pages longues, peu de couleur | Ctrl+F limité à la section, plus de clics |

## Règles communes

- La couleur d'un chapitre vient de son rang (AD-3) : six teintes par thème, puis on recommence.
- Un complément et une correction se reconnaissent à leur libellé et à leur forme, pas seulement à leur couleur.
- Un texte a un contraste d'au moins 4,5:1 dans les deux thèmes.
- Sur téléphone, chaque ligne de tableau devient un bloc titré par sa première cellule.
- Les mouvements s'arrêtent si le système demande de les réduire.
- Les trois polices sont libres (SIL OFL 1.1), donc compatibles avec AD-16.

## Hypothèses

- Le thème suit celui du système, comme aujourd'hui. Le sélecteur de thème n'existe que dans le panneau « Maquette ».
- Les écrans gardent les textes et les états de l'interface d'E01. Le chargement, l'erreur et l'écran vide gagnent seulement une mise en page.
- La liste des cours (A) mène aussi aux chapitres, et la liste des chapitres (A) cite les sections. Ces données sont déjà lues par l'interface.
- « Chapitre suivant » et, en B, une adresse par section (`#/<cours>/<chapitre>/<n>`) sont des ajouts de navigation, sans effet sur les données.
- Une espace insécable est posée à l'affichage avant la ponctuation double ; les fiches ne changent pas.
- Le titre du cours s'affiche avec une majuscule initiale ; ses accents manquent dans les données.

## Recommandation

Direction A : la fiche se relit pendant des heures, et la lecture continue avec les sources en marge y convient le mieux. Les formes de B (étapes, aplats) restent une bonne piste pour les QCM et les cartes.
