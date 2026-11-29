# Smart Doll : application parent (Angular)

Tableau de bord des parents : enfants, leçons, contrôle de la poupée en direct, historique et progression.
Tout vient du backend FastAPI (`http://localhost:8000`) ; l'URL et l'identifiant de la poupée sont dans `src/environments/environment.ts`.

## Commandes
```
npm install     # une seule fois
npm start       # http://localhost:4200 (le backend doit tourner sur le port 8000)
npm test        # tests unitaires
npm run build   # build de production
```

## Organisation
- `src/app/core` : modèles de l'API, services HTTP, intercepteur, guard, pipes, directives, fonctions utilitaires
- `src/app/features` : pages (auth, dashboard, enfants, leçons, historique, progression)
- `src/app/shared` : composants réutilisables (mascotte, états vides, graphique, toasts…)
- `src/styles.css` : design tokens (couleurs, rayons, ombres) et classes partagées
