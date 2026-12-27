# Revisio

Générateur de supports de révision à partir d'un cours : fiches détaillées, cartes mémoire,
QCM, exercices, partiels blancs corrigés et schémas.

L'interface (HTML, CSS, logique des quiz et des cartes) est écrite une seule fois. Pour chaque
cours, Claude ne produit que le contenu, dans un format de données fixe que l'interface affiche.

Statut : cadrage en cours.

## Ouvrir l'application

Double-cliquez sur `revisio.bat`, après un premier `npm ci` : il compile l'interface, démarre le serveur
et ouvre le navigateur sur `http://127.0.0.1:4317`. Fermez la fenêtre pour arrêter l'application.
Autrement :

```sh
npm run build
npm start
```

L'application liste les cours, puis les chapitres de chaque cours avec l'état de leur fiche. Ouvrir
un chapitre affiche sa fiche : la source de chaque élément avec la position actuelle de la diapo, les
Compléments à part, les Corrections avec leur raison et le nombre d'éléments retirés. Elle ne
fait que lire `content/`, n'est joignable que depuis ce poste et ne demande rien à Internet. Rechargez
la page après une génération.

## Générer les fiches et les schémas

```sh
npm run generate -- <course-slug>
```

Après le découpage, Claude rédige une fiche par chapitre, 2 chapitres à la fois (`concurrency`), puis
dessine au plus 3 schémas par chapitre (`maxDiagrams`) à partir de chaque fiche prête.
Relancer la commande ne refait que ce qui manque : une fiche valide est conservée tant que ses
diapos, vos notes, la langue et les consignes n'ont pas changé. Un titre de chapitre, une position de
diapo, un nom de fichier du cours, le modèle ou l'effort ne la périment pas.

| Option | Effet |
|---|---|
| `--chapter <id>` | Ce chapitre seulement |
| `--support notes` | Les fiches seulement |
| `--support diagrams` | Les schémas seulement, sans rédiger de fiche |
| `--force` | Régénère aussi les fiches et schémas à jour, sans refaire le découpage |
| `--split-only` | S'arrête après le découpage |

Un chapitre en échec n'arrête pas les autres. Si Claude est indisponible ou le quota atteint, aucun
autre chapitre n'est commencé : relancez la commande plus tard. Une exécution en échec envoie une
notification. Une seule génération d'un cours peut tourner à la fois.

Chaque élément d'une fiche est contrôlé avant publication :

1. le code vérifie ses sources, ses citations et sa formule ;
2. un appel Claude neuf le relit avec les diapos et leurs images : affirmation non soutenue, source
   fausse, preuve par le dessin non confirmée, Complément non signalé ;
3. Claude réécrit les seuls éléments en défaut, 2 fois au plus (`maxRepairs`) ;
4. un élément encore en défaut est retiré. La fiche échoue s'il n'en reste aucun.

Chaque schéma est vérifié sur son rendu, dans Microsoft Edge (installé, sans téléchargement) :

1. le code refuse un schéma qui cite un Complément ou sort de la liste SVG permise, puis, sur le
   rendu, un texte hors du cadre ou qui en chevauche un autre ;
2. un appel Claude neuf juge l'image avec la fiche et les diapos citées : idée montrée, liens et
   valeurs exacts, tout lisible, pas un simple réseau de mots ;
3. Claude redessine les seuls schémas refusés, 2 fois au plus (`maxRepairs`) ;
4. un schéma encore refusé n'est pas publié et les schémas du chapitre sont en échec. Les schémas
   acceptés ne sont écrits que s'il n'existe aucune version valide pour la fiche actuelle.

Sans Edge, aucun schéma n'est publié et l'exécution s'arrête.

PowerPoint reçoit une copie sans macro ni lien externe : une image liée d'un
`.pptx` n'apparaît pas sur la diapo, insérez-la dans le fichier.

Vos notes, facultatives, vont dans `cours/<dossier>/notes/` (`.md`, `.txt`, `.pdf`). Un fichier qui
porte l'identifiant d'un chapitre sert à ce chapitre, celui qui porte le nom d'un document à ses
chapitres, tout autre à tout le cours.

Fichiers écrits, par chapitre, dans `content/<course-slug>/<chapter-id>/` :

- `notes.json` : la fiche. Une version valide n'est jamais supprimée par un échec.
- `notes.status.json` : la dernière tentative (`ready` ou `failed`, raison, éléments retirés,
  appels à Claude).
- `diagrams.json` et `diagrams.status.json` : les schémas et leur dernière tentative. Un chapitre sans
  fiche prête, ou dont la fiche ne contient que des Compléments, n'en a pas. La fiche affiche chaque
  schéma après le dernier élément qu'il cite.

## Lire le score de tokens

```sh
npm run tokens -- <course-slug>
```

La commande lit `content/`, n'écrit rien et n'appelle pas Claude. Elle affiche :

- les tokens de sortie de la détection des chapitres et de chaque support des chapitres actuels,
  réparations et échecs compris, puis le score avec et sans les schémas ;
- les tokens d'entrée et de cache, hors objectif ;
- la comparaison à l'objectif de 42 000 tokens sans les schémas, une fois les fiches, QCM et cartes
  de tous les chapitres générés et leurs comptes complets ;
- si l'interface et le format de données (`src/ui`, `src/format`) sont restés identiques pendant les
  générations du cours, d'après les empreintes git notées dans `content/<course-slug>/runs.json`.

## Découper un cours

Placez les fichiers `.pptx` ou `.pdf` du cours dans `cours/<dossier>/`, puis :

```sh
npm run generate -- <course-slug> --split-only
```

La commande prépare les diapos, demande à Claude Code (connecté à votre abonnement) de proposer
les chapitres, les vérifie, les fige dans `content/<course-slug>/course.json` et les affiche avec
leurs plages de diapos. Les exécutions suivantes relisent ce découpage sans appeler Claude.

### Quand les fichiers changent

Une diapo inchangée garde son identifiant et son chapitre, même si le fichier est complété,
réenregistré ou renommé. Les diapos ajoutées à l'intérieur d'un chapitre le rejoignent. Claude
n'est appelé que pour les diapos ajoutées au début, à la fin ou entre deux chapitres, et pour les
nouveaux fichiers. Une diapo déplacée ou modifiée compte comme retirée puis ajoutée. Un chapitre
sans diapo est « retiré » : la commande le nomme, et il revient si ses diapos reviennent.

Pour redécouper tout le cours :

```sh
npm run generate -- <course-slug> --split-only --resplit
```

Les nouveaux chapitres reprennent l'identifiant de l'ancien avec lequel ils partagent le plus de
diapos. Modifier une plage de `revisio.json` ne redécoupe que son document. Un échec garde le
découpage précédent.

### `revisio.json`

Fichier facultatif, dans le dossier du cours, qui l'emporte sur Claude :

```json
{
  "title": "Dynamique des systèmes",
  "language": "fr",
  "documents": [
    {
      "file": "Livre 1.pptx",
      "chapters": [{ "title": "Introduction", "firstSlide": 1, "lastSlide": 44 }]
    }
  ]
}
```

Tout est facultatif, sauf `file` et les trois champs d'une plage. Le titre par défaut est le nom
du dossier, la langue `fr`. Un document dont les plages couvrent toutes les diapos n'est pas envoyé
à Claude.
