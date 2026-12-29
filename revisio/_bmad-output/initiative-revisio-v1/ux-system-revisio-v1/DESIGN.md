---
name: "Revisio, Pas à pas"
description: "Design de l'interface de révision : une section par écran, dans la couleur du chapitre, en clair et en sombre."
status: final
updated: 2026-12-29
sources:
  - work/_design/direction-b.html
  - work/_design/src/core.css
  - work/_design/src/b.css
  - work/_design/src/b.js
  - work/_design/src/core.js
colors:
  bg: '#ffffff'
  bg-dark: '#17161a'
  ink: '#19171c'
  ink-dark: '#e9e7ec'
  mute: '#625e69'
  mute-dark: '#a7a2af'
  soft: '#f4f2f6'
  soft-dark: '#232127'
  rule: '#dedae3'
  rule-dark: '#3a3740'
  outline: '#8d86a0'
  outline-dark: '#7d7690'
  bad: '#b01c33'
  bad-dark: '#ff9aa6'
  field-ink: '#19171c'
  field-ink-dark: '#19171c'
  white: '#ffffff'
  white-dark: '#ffffff'
  pitfall-bg: '#19171c'
  pitfall-bg-dark: '#322f38'
  pitfall-ink: '#f5f2f8'
  pitfall-ink-dark: '#f5f2f8'
  bar-bg: '#19171c'
  bar-bg-dark: '#3a3642'
  chapter-1: '#ffc93c'
  chapter-1-dark: '#e9b733'
  chapter-2: '#8cc8ff'
  chapter-2-dark: '#7ab4e8'
  chapter-3: '#ff9d8a'
  chapter-3-dark: '#ea8d7b'
  chapter-4: '#8fdcae'
  chapter-4-dark: '#7cc79a'
  chapter-5: '#c9b0ff'
  chapter-5-dark: '#b59eea'
  chapter-6: '#ffabd4'
  chapter-6-dark: '#e898be'
  chapter-1-tint: '#fff1cc'
  chapter-1-tint-dark: '#362e1e'
  chapter-2-tint: '#e1f1ff'
  chapter-2-tint-dark: '#262e39'
  chapter-3-tint: '#ffe6e1'
  chapter-3-tint-dark: '#372829'
  chapter-4-tint: '#e2f6ea'
  chapter-4-tint-dark: '#26312d'
  chapter-5-tint: '#f1eaff'
  chapter-5-tint-dark: '#2f2a39'
  chapter-6-tint: '#ffe9f4'
  chapter-6-tint-dark: '#362a33'
typography:
  body: { fontFamily: '"Atkinson Next", "Segoe UI", system-ui, sans-serif', fontSize: '18px', fontWeight: 400, lineHeight: 1.6 }
  reading: { fontSize: '19px', lineHeight: 1.62 }
  reading-phone: { fontSize: '18px', lineHeight: 1.6 }
  brand: { fontSize: '22px', fontWeight: 800, letterSpacing: '-0.02em' }
  page-title: { fontSize: 'clamp(2.1rem, 5.4vw, 3.8rem)', fontWeight: 750, lineHeight: 1.08, letterSpacing: '-0.022em' }
  section-title: { fontSize: 'clamp(1.9rem, 4vw, 2.75rem)', fontWeight: 750, lineHeight: 1.08, letterSpacing: '-0.022em' }
  rail-title: { fontSize: '1.55rem', fontWeight: 750, lineHeight: 1.14, letterSpacing: '-0.015em' }
  message-title: { fontSize: 'clamp(1.9rem, 4.6vw, 3rem)', fontWeight: 750, lineHeight: 1.08 }
  course-title: { fontSize: 'clamp(1.9rem, 5vw, 3.6rem)', fontWeight: 750, lineHeight: 1.05, letterSpacing: '-0.025em' }
  course-title-many: { fontSize: 'clamp(1.6rem, 3.4vw, 2.4rem)', fontWeight: 750, lineHeight: 1.05 }
  tile-title: { fontSize: 'clamp(1.35rem, 2.4vw, 1.75rem)', fontWeight: 720, lineHeight: 1.15, letterSpacing: '-0.015em' }
  table: { fontSize: '17px', lineHeight: 1.48 }
  nav: { fontSize: '16px', lineHeight: 1.3 }
  label: { fontSize: '15.5px', fontWeight: 760, lineHeight: 1.3 }
  meta: { fontSize: '15px', lineHeight: 1.4 }
  chip: { fontSize: '14.5px', fontWeight: 550, lineHeight: 1.3 }
  code: { fontFamily: 'ui-monospace, "Cascadia Code", Consolas, monospace', fontSize: '0.86em' }
  diagram: { fontFamily: 'system-ui, "Segoe UI", sans-serif', fontSize: '18px' }
spacing:
  '1': '4px'
  '2': '6px'
  '3': '10px'
  '4': '12px'
  '5': '18px'
  '6': '24px'
  '7': '28px'
  '8': '42px'
  '9': '56px'
  page-x: 'clamp(18px, 4vw, 48px)'
  page-top: 'clamp(22px, 4vw, 48px)'
  page-bottom: '120px'
  sheet-x: 'clamp(22px, 5vw, 72px)'
  sheet-x-phone: '18px'
  rail-width: '340px'
  page-max: '1180px'
  reading-max: '760px'
rounded:
  xs: '5px'
  sm: '9px'
  md: '12px'
  lg: '18px'
  xl: '20px'
  '2xl': '26px'
  '3xl': '28px'
  full: '9999px'
motion:
  ease: 'cubic-bezier(.2, .8, .2, 1)'
  hover-rail: '200ms'
  fade: '250ms'
  hover-back: '250ms'
  hover-next: '300ms'
  tile-lift: '350ms'
  drawer: '350ms'
  slide-out: '180ms'
  slide-in: '380ms'
  morph: '420ms'
  strips: '500ms'
  tile-number: '600ms'
  wait: '700ms'
  wait-stagger: '120ms'
breakpoints:
  compact: '899px'
  phone: '640px'
components:
  course-card: { background: '{colors.soft}', rounded: '{rounded.3xl}' }
  chapter-tile: { background: '{colors.chapter-1}', color: '{colors.field-ink}', rounded: '{rounded.2xl}', padding: '26px' }
  rail: { background: '{colors.chapter-1}', color: '{colors.field-ink}', width: '{spacing.rail-width}' }
  step-bar: { track: '{colors.rule}', fill: '{colors.chapter-1}', height: '7px' }
  source-chip: { background: '{colors.soft}', color: '{colors.mute}', rounded: '{rounded.sm}' }
  definition: { background: '{colors.chapter-1-tint}', rounded: '{rounded.lg}' }
  pitfall: { background: '{colors.pitfall-bg}', color: '{colors.pitfall-ink}', rounded: '{rounded.lg}' }
  complement: { border: '2px dashed {colors.outline}', rounded: '{rounded.lg}' }
  correction: { border: '2px solid {colors.ink}', rounded: '{rounded.lg}' }
  next-card: { background: '{colors.chapter-1}', color: '{colors.field-ink}', rounded: '{rounded.xl}' }
  phone-bar: { background: '{colors.bar-bg}', color: '{colors.white}', rounded: '29px' }
---

# Design de Revisio : Pas à pas

Direction B, choisie par l'étudiant (OQ-8). Ce document décrit la maquette `work/_design/direction-b.html` (hors git) ; `src/format/design.ts` en porte les valeurs (AD-16). E02 à E04 reprennent ces jetons et ces composants.

## Brand & Style

Une section par écran, des repères de position forts, de grands aplats vifs sur un fond neutre. La couleur dit dans quel chapitre on se trouve. Le mouvement indique le sens du déplacement. Les ombres ne servent qu'aux éléments flottants.

## Colors

Dans les jetons, `-dark` désigne le thème sombre. Le thème suit celui du système.

| Jeton | Usage |
|---|---|
| `bg`, `ink` | Fond et texte |
| `mute` | Texte secondaire : position, sources, énoncé du cours dans une correction |
| `soft` | Carte de cours, étiquettes, formule, code, lignes paires d'un tableau |
| `rule` | Filets et étapes non atteintes |
| `outline` | Contour d'un complément |
| `bad` | Échec : pastille de cours, état d'une fiche illisible |
| `field-ink`, `white` | Texte sur un aplat ; inversion (élément courant, bouton rond, barre téléphone) |
| `chapter-n` | Aplat d'un chapitre, toujours sous du texte `field-ink` |
| `chapter-n-tint` | Fond sous du texte `ink` : gras, définition, tuile sans fiche, titre de ligne au téléphone |

**Couleur d'un chapitre** : `n = (rang % 6) + 1`, le rang partant de 0 dans le cours (AD-3). Jaune, bleu, corail, vert, violet, rose, puis on recommence. Tout ce qui dit `chapter-1` dans `components` prend la teinte du chapitre. Une teinte `tint` mêle l'aplat au blanc (26 %) ou à `bg-dark` (15 %).

## Typography

**Atkinson Hyperlegible Next** partout (SIL OFL 1.1), variable 200–800, romain et italique, sous-ensemble latin. Les fichiers `.woff2` sont versionnés avec leur licence et servis par `src/server` (AD-2, AD-16). Code en police à chasse fixe du système.

- Titres équilibrés (`text-wrap: balance`), texte de fiche en `pretty`.
- Le titre d'un cours s'affiche avec une majuscule initiale.
- À l'affichage, une espace insécable précède `: ; ! ? » % →` là où il y a une espace, et suit `«`. Les données, le code et les formules ne changent pas.

## Layout & Spacing

| Largeur | Disposition |
|---|---|
| > 899 px | Fiche en deux colonnes : rail de 340 px fixe sur la hauteur, lecture de 760 px au plus, centrée |
| ≤ 899 px | Une colonne : le rail devient l'en-tête, barre d'étapes collée en haut, barre flottante en bas |
| ≤ 640 px | Cartes et correction empilées, tableaux en blocs, texte de fiche à 18 px |

### Écrans

**Cours** (`#/`) : « Revisio », puis une carte par cours. À gauche, le titre et ses pastilles ; à droite, une bande de couleur numérotée par chapitre. Cours unique : carte haute (jusqu'à 340 px) ; plusieurs : 200 px au moins. Au téléphone, les bandes passent au-dessus du titre ; avec plusieurs cours, elles sont plus basses et absentes d'un cours sans chapitre.

**Chapitres** (`#/<cours>`) : « Tous les cours », titre du cours et pastilles, puis une grille de tuiles (colonnes de 430 px au moins, une seule si la place manque).

**Fiche** (`#/<cours>/<chapitre>/<n>`) :

| Zone | Ordinateur | Téléphone |
|---|---|---|
| Rail | Retour au cours, titre du chapitre, document, états, liens « Faire le QCM » et « Réviser les cartes », éléments retirés, liste des sections (défile seule, section courante centrée) | En-tête sans la liste des sections |
| Lecture | Barre d'étapes, « Section n sur N », titre, éléments, carte « suivant » | Idem |
| Navigation | Liste du rail | Barre : précédent, « n / N » (ouvre le sommaire), suivant |

**QCM** (`#/<cours>/<chapitre>/qcm`) : voir [QCM](#qcm).

**Cartes** (`#/<cours>/<chapitre>/cartes`) : voir [Cartes](#cartes).

**Messages** : « Revisio », lien de retour éventuel, puis titre et texte dans 640 px.

## Elevation & Depth

Aucune ombre sur le contenu : les plans se distinguent par `soft`, `tint` et les aplats. Seuls la barre du téléphone (`0 8px 26px #0005`) et le voile derrière le sommaire (`#0008`) s'élèvent.

## Shapes

Coins très arrondis, d'autant plus que la surface est grande : 9 px pour une étiquette, 18 px pour un bloc de fiche, 26 à 28 px pour une carte. Cercle pour le bouton « ouvrir ». Les puces de liste sont des carrés de 13 px arrondis à 4 px, dans la couleur du chapitre.

## Components

### Navigation

| Composant | Contenu et apparence |
|---|---|
| Pastille de cours | « découpage échoué » ou « à régénérer » : fond `bad`, texte `bg`, forme pilule |
| Carte de cours | Lien entier. Au survol, la première bande s'élargit |
| Tuile de chapitre | Aplat, numéro géant en filigrane, titre, « Fiche : *état* », « Schémas : *état* », « QCM : *état* » et « Cartes : *état* » l'un sous l'autre, bouton rond flèche. 290 px au moins (210 au téléphone). Au survol, la tuile monte de 5 px et le numéro pivote |
| Tuile sans fiche | Fond `tint`, contour intérieur de 2 px dans l'aplat, ni lien, ni flèche, ni survol ; « échoué » et « à régénérer » en `bad` |
| Rail | Aplat du chapitre. « Schémas : *état* », « QCM : *état* » et « Cartes : *état* » sous l'état de la fiche, puis les liens « Faire le QCM » et « Réviser les cartes » si le support est lisible. Section courante en texte `white` sur fond `field-ink`. « échec de la mise à jour » en pastille inversée, sur le rail comme sur une tuile |
| Avis de retrait | Encadré blanc à demi transparent sur le rail |
| Barre d'étapes | Un segment par section, rempli jusqu'à la section courante. Décorative |
| Carte « suivant » | Aplat, surtitre et titre, flèche. « Section suivante » ; à la dernière section « Chapitre suivant », dans la couleur de ce chapitre, s'il a la fiche ; sinon « Fin du chapitre — Retour aux chapitres ». À la dernière section, les cartes « Faire le QCM » puis « Réviser les cartes » la précèdent, chacune si son support est lisible |
| Barre du téléphone | Flottante, centrée ; flèches de 52 × 48 px, estompées et inactives aux bornes |
| Sommaire | Feuille montant du bas (popover), 78 % de la hauteur au plus, aplat du chapitre, lignes de 46 px au moins |

### Fiche

Les éléments sont espacés de 28 px. La forme et le libellé disent leur nature, pas la couleur seule.

| Élément | Apparence |
|---|---|
| Paragraphe, liste | Texte nu ; gras surligné en `tint` (sans surlignage dans une définition, un piège, une correction ou un complément) |
| Sources | Sous l'élément, une étiquette par source, avec une icône de diapo et le libellé actuel (« diapo 4 », « notes de la diapo 5 », « notes de l'étudiant (seance.md) », « diapo 4 (retirée du cours) », « diapo introuvable ») |
| Définition | Terme en grand et texte, sur un bloc `tint` |
| Piège | Bloc sombre, libellé « Piège » dans la couleur du chapitre |
| Formule | MathML centré sur fond `soft`, défilement horizontal si trop large ; si KaTeX échoue, le LaTeX en code |
| Tableau | En-tête dans l'aplat, coins arrondis, une ligne sur deux en `soft`, première colonne en gras léger. ≤ 640 px : un bloc par ligne, titré par la première cellule sur `tint`, chaque autre cellule précédée de son en-tête |
| Complément | Contour en tirets, libellé « Complément » à cheval sur le bord ; son contenu perd les fonds de piège et de formule, et l'en-tête de tableau passe en `soft` |
| Correction | Cadre plein : « Énoncé du cours » (fond `soft`, texte `mute`, sources) et « Correction » (coche) côte à côte, « Raison : » sur toute la largeur. Empilés au téléphone |
| Schéma | Après le dernier élément qu'il cite : titre en gras, image à la largeur de lecture (filet `rule` de 1 px, coins de 18 px), puis les sources des éléments cités. S'il cite une correction, mention « Correction » dans un cadre `ink` de 2 px. Image claire ou sombre selon le système, nommée par son texte alternatif |

## QCM

Même disposition que la fiche : rail (« La fiche », titre du chapitre, « QCM : *état* »), barre d'étapes, lecture. Une question à la fois. Ni barre de téléphone, ni flèches du clavier.

| Zone | Apparence |
|---|---|
| Position et énoncé | « Question *n* sur *N* », énoncé en `rail-title` |
| Choix | Quatre boutons pleine largeur, contour `outline` de 2 px, coins de 12 px. Figés après la réponse |
| Choix juste | Aplat du chapitre, texte `field-ink`, mention « Bonne réponse » |
| Choix faux retenu | Contour `bad`, mention « Votre réponse » |
| Verdict | « Juste » ou « Faux » en `rail-title`, annoncé (région `status`) ; après « Faux », la bonne réponse est aussi annoncée, sans s'afficher |
| Sous le verdict | Explication, sources des éléments cités sans doublon, mention « Correction » dans un cadre `ink` de 2 px s'il en cite une, puis « Question suivante » |
| Fin | « *x* bonne(s) réponse(s) sur *N* » et « Recommencer ». Un QCM terminé rouvert montre le score seul |

Rien de la correction n'apparaît avant la réponse. Les réponses sont gardées dans le navigateur : au rechargement, la première question sans réponse ; un QCM modifié repart à la question 1.

## Cartes

Même disposition que le QCM : rail (« La fiche », titre du chapitre, « Cartes : *état* »), barre d'étapes de la série, lecture. Une carte à la fois. Ni barre de téléphone, ni flèches du clavier.

| Zone | Apparence |
|---|---|
| Position et recto | « Carte *n* sur *N* » dans la série, recto en `rail-title`, puis « Retourner » |
| Verso | Sous le recto, qui reste, après un filet `rule`, en `reading` ; annoncé (région `status`) |
| Sous le verso | Sources des éléments cités sans doublon, mention « Correction » dans un cadre `ink` de 2 px s'il en cite une, puis « Je savais » et « À revoir » |
| Fin | « *x* carte(s) sue(s) et *y* à revoir », d'après le dernier jugement de chaque carte ; « Revoir les cartes à revoir » si *y* > 0, et « Revoir toutes les cartes ». Une série terminée rouverte montre ce résultat |

Les boutons ont l'apparence de « Question suivante » et passent à la ligne si la place manque. La série, les jugements et la position sont gardés dans le navigateur : au rechargement, la même carte, côté recto ; des cartes modifiées repartent de zéro.

## Schémas

Un schéma est un SVG de 760 unités de large, affiché par `<img>` : il ne reçoit ni le CSS ni la police de la page. `wrapDiagram` lui ajoute un fond `bg` et sa feuille de style, claire ou sombre, dans la couleur du chapitre. Texte en `diagram` (police du système), traits de 2 unités en `ink`.

| Classe | Apparence |
|---|---|
| (aucune) | Forme sans fond, trait `ink` ; texte `ink` |
| `box` | Fond `soft` |
| `accent` | Aplat `chapter-n` |
| `soft` | Zone `chapter-n-tint`, sans trait |
| `line` | Trait ou courbe sans fond |
| `dashed` | Trait `outline` en tirets |
| `head` | Pointe de flèche pleine `ink` |
| `label` | Texte secondaire `mute`, à la taille de `meta` |
| `strong` | Graisse de `label` |
| `on-accent` | Texte `field-ink` sur un aplat `accent` |

Les classes de forme ne colorent jamais un texte.

## Navigation

| Adresse | Écran |
|---|---|
| `#/` | Liste des cours |
| `#/<cours>` | Chapitres du cours |
| `#/<cours>/<chapitre>` | Fiche, section 1 |
| `#/<cours>/<chapitre>/<n>` | Section `n`, à partir de 1 |
| `#/<cours>/<chapitre>/qcm` | QCM du chapitre |
| `#/<cours>/<chapitre>/cartes` | Cartes du chapitre |

- Un `n` non numérique ou nul donne la section 1 ; un `n` trop grand, la dernière.
- Chaque section est une adresse : « Précédent » du navigateur y revient, et elle se met en favori. Tout changement d'adresse remonte en haut de page.
- On change de section par le rail, la carte « suivant », la barre ou le sommaire du téléphone, et les flèches du clavier.
- On change de chapitre par la carte « suivant » ou par la liste des chapitres. Un chapitre sans fiche n'a pas de lien.
- Retours : fiche vers le cours, cours et messages vers « Tous les cours », QCM et cartes vers la fiche.

### Mouvement

Transitions de vue du navigateur ; sans elles, l'écran change net.

| Déplacement | Effet |
|---|---|
| Section suivante | La section sort de 40 px vers la gauche, la nouvelle entre de 60 px par la droite (`slide-out`, `slide-in`) |
| Section précédente | Sens inverse |
| Entre écrans | Fondu (`fade`) |
| Tuile et rail d'un chapitre | La tuile se transforme en rail, et inversement (`morph`) |
| Sommaire | Monte du bas (`drawer`) |
| Chargement | Quatre carrés, couleurs 1 à 4, qui sautillent en décalé |

## States

| Cas | Affichage |
|---|---|
| Chargement | « Chargement… » et les quatre carrés |
| Serveur injoignable | « Impossible de lire les cours » ; « Vérifiez que Revisio est toujours ouvert, puis rechargez la page. » (`role="alert"`) |
| Aucun cours | « Aucun cours pour l'instant. » ; « Placez les fichiers d'un cours dans `cours/<dossier>/`, puis lancez `npm run generate -- <course-slug>`. » |
| Découpage échoué, cours illisible | Pastille sur la carte et sur le titre du cours |
| Cours sans chapitre | « Aucun chapitre à afficher. » |
| Cours, chapitre inconnu | « Ce cours n'existe pas. », « Ce chapitre n'existe pas. », avec retour |
| `course.json` illisible | « Ce cours est à régénérer. » |
| Fiche `à générer`, `échoué`, `à régénérer` | Tuile sans fiche ; par son adresse, le rail seul et une zone de lecture vide |
| Fiche `échec de la mise à jour` | Ancienne fiche lisible, état signalé, « Nombre d'éléments retirés inconnu. » |
| Schémas `à générer`, `échoué`, `à régénérer` | Fiche sans schéma, état signalé ; des schémas d'une autre version de la fiche comptent pour `à générer` |
| Schémas `échec de la mise à jour` | Schémas précédents de la fiche actuelle affichés, état signalé |
| QCM `à générer`, `échoué`, `à régénérer` | État signalé, aucun lien ; par son adresse, « Aucun QCM à afficher pour ce chapitre. » et le retour à la fiche. Un QCM d'une autre version de la fiche, ou sans fiche lisible, compte pour `à générer` |
| QCM `échec de la mise à jour` | QCM précédent de la fiche actuelle proposé, état signalé |
| Cartes `à générer`, `échoué`, `à régénérer` | État signalé, aucun lien ; par l'adresse, « Aucune carte à afficher pour ce chapitre. » et le retour à la fiche. Des cartes d'une autre version de la fiche, ou sans fiche lisible, comptent pour `à générer` |
| Cartes `échec de la mise à jour` | Cartes précédentes de la fiche actuelle proposées, état signalé |
| Fiche lisible faite de compléments seuls | Ni « QCM » ni « Cartes » sur la tuile et le rail, aucun lien |
| Éléments retirés | « *N* élément(s) retiré(s) de cette fiche, faute d'avoir passé la relecture. » |

## Accessibility

**Contraste.** Tout texte atteint 4,5:1 dans les deux thèmes, le filigrane décoratif excepté. Minima calculés : texte `field-ink` sur aplat 8,8 (clair) et 7,2 (sombre) ; `mute` sur `tint` 5,3 ; `bad` sur `tint` 5,7. En clair, un aplat sur `bg` reste sous 3:1 (1,5 au plus bas) : une étape ou une puce colorée ne porte jamais seule une information.

**Clavier.**
- Flèches gauche et droite : section précédente ou suivante, sans effet avec Maj, Alt, Ctrl ou Méta, ni dans un champ, un tableau ou une formule.
- Tous les liens et boutons s'atteignent par Tab ; Échap ferme le sommaire. Si un changement de section retire l'élément qui avait le focus, la nouvelle section le reçoit, sans contour.
- QCM : après une réponse, le focus va au verdict ; après « Question suivante » ou « Recommencer », à l'énoncé.
- Cartes : après « Retourner », le focus va au verso ; après un jugement ou une reprise, au recto suivant ; après la dernière carte, au résultat.
- Focus : contour de 3 px, décalé de 3 px, dans la couleur du texte de la surface : `ink` sur `bg`, `field-ink` sur un aplat (rail, sommaire), `white` sur la barre du téléphone.

**Lecteurs d'écran.** Sources précédées de « Source : » ; section courante marquée `aria-current="step"` ; listes de sections nommées « Sections » ; flèches de la barre nommées « Section précédente » et « Section suivante » ; icônes, bandes, numéros, étapes et carrés d'attente masqués ; en-têtes de tableau conservés au téléphone, visuellement masqués.

**Mouvement réduit.** Avec `prefers-reduced-motion: reduce`, aucune animation ni transition.

**Impression.** Non prévue.

## Maquette seulement

Ne fait pas partie du produit : le panneau « Maquette » (choix d'état, de thème, d'écran, lien vers la comparaison), le cadre de téléphone, les paramètres `?etat`, `?theme` et `?cadre`, les cours, chapitres et sources fictifs servant à montrer les états, les données et polices embarquées dans le HTML.

## Do's and Don'ts

| Faire | Ne pas faire |
|---|---|
| Tirer couleurs, polices et durées de `design.ts` | Écrire une valeur ailleurs (AD-16) |
| Choisir la couleur d'un chapitre par son rang | La choisir selon le cours |
| Mettre du texte `field-ink` sur un aplat | Mettre un aplat en couleur de texte sur `bg` |
| Distinguer complément et correction par libellé et forme | S'en remettre à la couleur |
| Changer l'affichage seul | Changer le format, les consignes ou les fiches |

## Assumptions

- Le contour de focus suit la couleur du texte de la surface. La maquette garde `ink` sur le sommaire et sur la barre du téléphone, où il se voit mal ou pas.
- Les jetons `spacing` et `rounded` nomment les valeurs principales de la maquette ; les ajustements propres à un composant se règlent sur elle et, repris dans `src/ui`, rejoignent `design.ts`.
