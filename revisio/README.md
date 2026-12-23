# Revisio

Générateur de supports de révision à partir d'un cours : fiches détaillées, cartes mémoire,
QCM, exercices, partiels blancs corrigés et schémas.

L'interface (HTML, CSS, logique des quiz et des cartes) est écrite une seule fois. Pour chaque
cours, Claude ne produit que le contenu, dans un format de données fixe que l'interface affiche.

Statut : cadrage en cours.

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
