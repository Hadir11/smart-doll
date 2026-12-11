# Smart Doll : application parent (Angular)

Interface web destinée aux **parents** pour piloter la poupée éducative connectée :
gérer les enfants, créer des leçons, lancer/arrêter une session et suivre les progrès.

L'application consomme l'API FastAPI du dépôt à l'adresse `http://localhost:8000`.
Elle fait partie du projet [Smart Doll](../README.md).

---

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Démarrage](#démarrage)
- [Configuration](#configuration)
- [Organisation du code](#organisation-du-code)
- [Authentification](#authentification)
- [Rendu serveur (SSR)](#rendu-serveur-ssr)
- [Tests](#tests)
- [Build et déploiement](#build-et-déploiement)

---

## Fonctionnalités

| Page | Contenu |
|------|---------|
| Accueil (`/`) | Page de présentation publique |
| Connexion / Inscription (`/login`, `/register`) | Création de compte et authentification |
| Tableau de bord (`/app/dashboard`) | Statut de la poupée en direct, leçon en cours, lancement/arrêt, contrôle des LED, conversation en temps réel, dernier résultat, statistiques et graphique hebdomadaire |
| Enfants (`/app/enfants`) | Ajout, modification, suppression d'enfants (nom, âge, poupée) |
| Leçons (`/app/lecons`) | Création, modification, activation/désactivation de leçons, par enfant |
| Historique (`/app/historique`) | Liste des sessions passées et détail (messages + réponses) |
| Progression (`/app/progression`) | Taux de réussite, niveau de difficulté et conseils par leçon |
| Paramètres (`/app/parametres`) | Profil (nom, téléphone), email, mot de passe, avatar, nom de la poupée |

Un sélecteur d'enfant global (dans l'en-tête) permet de basculer le contexte des pages
marquées « par enfant » (leçons, historique, progression).

---

## Stack technique

- **Angular 22** — composants *standalone*, `signals`, nouveau flux de contrôle (`@if`, `@for`).
- **Angular SSR** (`@angular/ssr`, `express`) — rendu serveur des pages publiques.
- **TailwindCSS 4** + PostCSS — design tokens et utilitaires (`src/styles.css`).
- **Chart.js 4** — graphiques de progression.
- **Vitest** + **jsdom** — tests unitaires.
- **RxJS** pour les appels HTTP.

---

## Démarrage

Prérequis : Node.js (avec `npm`) et le **backend en marche** sur le port 8000
(voir le [README principal](../README.md)).

```bash
npm install     # une seule fois
npm start       # http://localhost:4200
```

Autres commandes :

```bash
npm run build   # build de production (SSR compris)
npm test        # tests unitaires (Vitest)
npm run watch   # build en mode développement, à la volée
```

> Avec Docker, tout le serveur (API + app web) est servi automatiquement ; voir
> [`../DOCKER.md`](../DOCKER.md).

---

## Configuration

Toute la configuration tient dans `src/environments/environment.ts` :

```ts
export const environment = {
  apiUrl: 'http://localhost:8000', // adresse du backend FastAPI
  dollId: 'doll1',                 // identifiant de la poupée (doll_id)
};
```

En production (Docker), cette URL est réécrite automatiquement dans les fichiers buildés à
partir de la variable `PUBLIC_HOST` (voir `docker/entrypoint.sh`).

---

## Organisation du code

```
src/app/
├── app.config.ts        # providers : router, HttpClient + interceptor, hydration SSR
├── app.routes.ts        # routes (publiques + /app protégées par le guard)
├── app.routes.server.ts # mode de rendu par route (prérendu vs client)
├── core/
│   ├── models/          # types fidèles aux réponses de l'API
│   ├── services/        # AuthService, ChildrenService, TopicsService, DollService,
│   │                    # SessionsService, ProfileService, LiveLessonService, ...
│   ├── guards/          # auth-guard (protège /app)
│   ├── interceptors/    # auth.interceptor (Bearer + déconnexion sur 401/403)
│   ├── pipes/           # percent, tunis-time…
│   ├── directives/      # auto-scroll, status-highlight
│   └── utils/           # dashboard-stats, pagination, recherche, erreurs API…
├── features/            # pages : landing, auth, dashboard, enfants, lecons,
│                        #         historique, progression, parametres
├── layout/              # main-layout (sidebar + header + router-outlet)
└── shared/
    ├── components/      # header, sidebar, mascotte, sélecteur d'enfant
    └── ui/              # boutons/dialog/modale, avatar, graphique, toasts, skeletons…
```

Conventions : les services sont injectés via `inject()`, l'état réactif utilise des
`signal()`, le formatage des dates suit le fuseau Tunis (`tunis-time.pipe.ts`).

---

## Authentification

- Le jeton **JWT** est stocké dans `sessionStorage` (clé `smartdoll.token`), jamais dans
  l'URL ni les logs. Il n'est pas accessible pendant le SSR (accès protégés par
  `isPlatformBrowser`).
- `auth.interceptor.ts` ajoute `Authorization: Bearer <jeton>` à chaque requête vers l'API
  (sauf `/auth/`) et déconnecte l'utilisateur sur une réponse `401`/`403`.
- `auth-guard.ts` bloque l'accès aux routes `/app/**` si l'utilisateur n'est pas connecté
  ou si le jeton est expiré.

---

## Rendu serveur (SSR)

`app.routes.server.ts` définit le mode de rendu par route :

- les pages privées `app/**` sont rendues **côté client** (elles dépendent de la connexion) ;
- les autres pages sont **prérendues** au build.

Pour servir le build SSR localement :

```bash
node dist/smart-doll-parent/server/server.mjs
```

---

## Tests

Les tests unitaires utilisent **Vitest** avec le `HttpTestingController` d'Angular pour
vérifier les services HTTP (login, enfants, leçons, sessions, poupée), les utilitaires et
les composants.

```bash
npm test
```

---

## Build et déploiement

```bash
npm run build
```

Le résultat est produit dans `dist/smart-doll-parent/` (browser + server). Dans le dépôt,
le `Dockerfile` à la racine construit l'application et la sert via Node/Express aux côtés
de l'API FastAPI, du broker MQTT et de la base json-server, le tout dans un seul conteneur.
