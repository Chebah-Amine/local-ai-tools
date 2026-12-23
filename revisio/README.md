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
leurs plages de diapos. Les exécutions suivantes relisent ce découpage sans appeler Claude. La
commande échoue quand les diapos changent ou quand une plage donnée ne correspond plus à un
chapitre : supprimez `content/<course-slug>/` pour redécouper.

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
