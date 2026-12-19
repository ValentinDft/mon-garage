# Polices auto-hébergées

Les `.woff2` sont les sous-ensembles servis par Google Fonts, récupérés depuis la feuille :

```
https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600&display=swap
```

| Fichier                      | Famille    | Sous-ensemble |
| ---------------------------- | ---------- | ------------- |
| `bebas-neue-latin.woff2`     | Bebas Neue | latin         |
| `bebas-neue-latin-ext.woff2` | Bebas Neue | latin-ext     |
| `inter-latin.woff2`          | Inter      | latin         |
| `inter-latin-ext.woff2`      | Inter      | latin-ext     |

Les `@font-face` qui les déclarent sont dans `src/styles/_fonts.scss`, avec les `unicode-range`
d'origine : le sous-ensemble latin couvre le français (« œ » compris), latin-ext n'est téléchargé
que si un glyphe le demande. Inter est une police variable, donc un seul fichier sert les graisses
400, 500 et 600.

Les deux familles sont publiées sous **SIL Open Font License 1.1**. Pour une redistribution
strictement conforme, le texte complet de la licence et les mentions de copyright amont sont à
déposer ici à côté des fichiers.
