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
Compléments à part, les Corrections avec leur raison et le nombre d'éléments retirés.

Depuis la fiche, « Faire le QCM » pose les questions du chapitre une par une : correction immédiate
avec explication et sources, score à la fin, et « Recommencer ». Vos réponses restent dans le
navigateur jusqu'à ce que le QCM change.

« Réviser les cartes » montre les cartes du chapitre une par une : « Retourner » affiche le verso, ses
sources et « Correction » le cas échéant, puis vous jugez « Je savais » ou « À revoir ». À la fin, le
compte des cartes sues et à revoir, et la reprise des seules cartes à revoir ou de toutes. La série en
cours reste dans le navigateur jusqu'à ce que les cartes changent. Une fiche faite de compléments seuls
n'a ni QCM ni cartes.

L'application ne fait que lire `content/`, n'est joignable que depuis ce poste et ne demande rien à
Internet. Rechargez la page après une génération.

## Générer les fiches, les schémas, les QCM et les cartes

```sh
npm run generate -- <course-slug>
```

Après le découpage, Claude rédige une fiche par chapitre, 2 chapitres à la fois (`concurrency`), puis
dessine au plus 3 schémas par chapitre (`maxDiagrams`) à partir de chaque fiche prête, puis rédige un
QCM d'au plus 18 questions (`maxQuestions`) par chapitre à partir de la fiche seule, puis au plus 36
cartes mémoire (`maxCards`), elles aussi à partir de la fiche seule.
Relancer la commande ne refait que ce qui manque : une fiche valide est conservée tant que ses
diapos, vos notes, la langue et les consignes n'ont pas changé. Un titre de chapitre, une position de
diapo, un nom de fichier du cours, le modèle ou l'effort ne la périment pas.

| Option | Effet |
|---|---|
| `--chapter <id>` | Ce chapitre seulement |
| `--support notes` | Les fiches seulement |
| `--support diagrams` | Les schémas seulement, sans rédiger de fiche |
| `--support quiz` | Les QCM seulement, à partir des fiches prêtes |
| `--support cards` | Les cartes seulement, à partir des fiches prêtes |
| `--force` | Régénère aussi les supports à jour, sans refaire le découpage |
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

Sans Edge, aucun schéma n'est publié et les schémas s'arrêtent ; les QCM et les cartes sont quand même rédigés.

Chaque question de QCM a 4 choix, un seul juste, et une explication. Elle est contrôlée ainsi :

1. le code vérifie sa forme, ses longueurs, les éléments de la fiche qu'elle cite (jamais un
   Complément) et refuse une explication qui désigne un choix par sa lettre ou son rang ;
2. un appel Claude neuf la relit avec la fiche ;
3. Claude réécrit les seules questions en défaut, 2 fois au plus (`maxRepairs`) ;
4. une question encore en défaut est retirée. Le QCM échoue s'il n'en reste aucune.

Le code fixe l'ordre des choix d'après leurs textes, pour que la bonne réponse change de place.

Chaque carte mémoire a un recto et un verso courts, sans explication ni source. Elle suit le même
contrôle : le code vérifie ses longueurs, les éléments de la fiche qu'elle cite et refuse deux cartes
de même recto, puis relecture, réparation et retrait.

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
- `quiz.json` et `quiz.status.json` : le QCM et sa dernière tentative (questions retirées comprises).
- `cards.json` et `cards.status.json` : les cartes et leur dernière tentative.

## Lire le score de tokens

```sh
npm run tokens -- <course-slug>
```

La commande lit `content/`, n'écrit rien et n'appelle pas Claude. Elle affiche :

- le score : les tokens de sortie des QCM et des cartes des chapitres actuels, réparations et échecs
  compris ;
- le nombre de questions de QCM et de cartes, face aux 74 et 142 de la référence ;
- le palier atteint. Pour 4 chapitres : Passable 39 500 tokens au plus, Bon 34 000, Excellent
  28 000 ; au prorata des chapitres ailleurs, sans ceux dont la fiche ne contient que des
  Compléments. Le verdict attend les QCM et les cartes de tous les
  chapitres, avec des comptes complets ;
- hors score, la détection des chapitres, les fiches, les schémas et les tokens d'entrée et de cache ;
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
