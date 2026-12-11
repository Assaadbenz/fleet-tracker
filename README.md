# Ma flotte

Suivi de flotte pour un seul responsable : véhicules, entretiens, bons d'intervention, pleins de carburant, chauffeurs et coûts. Interface en français, montants en dirhams, plaques au format marocain.

- **Frontend** : Next.js 16 (App Router, Server Actions), React 19, Tailwind CSS 4
- **API** : NestJS 10, Prisma 5, PostgreSQL 16, BullMQ sur Redis 7

## Ce que fait l'application

- **Véhicules** : fiche par camion avec relevés kilométriques, consommation (L/100 km, méthode du plein complet), coût d'entretien cumulé et chauffeurs affectés.
- **Entretiens planifiés** : un intervalle en km, en mois, ou les deux. Une échéance est « bientôt » à 1 000 km ou 14 jours près, « en retard » au-delà.
- **Bons d'intervention** : créés automatiquement quand un entretien arrive à échéance (au relevé kilométrique, au plein, ou par le scan horaire), ou à la main. Tant qu'un bon est ouvert, le véhicule passe « À l'atelier ». Terminer le bon relance l'entretien planifié à partir du kilométrage et de la date du jour.
- **Carburant** : historique des pleins et consommation par véhicule et pour la flotte.
- **Chauffeurs** : liste simple avec alerte quand le permis expire dans les 30 jours.
- **Tableau de bord** : ce qu'il y a à faire, les dépenses du mois et un graphique sur 12 mois (avec vue tableau).
- **Exports CSV** des véhicules et des bons d'intervention (compatibles Excel).

## Premier lancement

Le premier compte créé devient le propriétaire, puis l'inscription se ferme. Ouvrez l'application : sans compte, elle vous envoie sur `/setup` pour le créer.

## Démarrer avec Docker

Une seule commande, Docker doit être installé :

```bash
./start.sh
```

Au premier lancement, le script crée `.env` avec des mots de passe et un `JWT_SECRET` aléatoires, construit et démarre tout, puis ouvre `http://localhost:3000`. Les migrations de base de données s'appliquent au démarrage de l'API. Pour arrêter : `docker compose --profile full down`.

Si vous ouvrez l'application depuis un autre appareil en HTTP simple (par exemple `http://192.168.1.20:3000`), ajoutez `COOKIE_SECURE=false` dans `.env`, sinon le navigateur refuse le cookie de session. Derrière HTTPS, laissez-le vide.

## Développement local

Base de données et Redis :

```bash
docker compose up -d postgres redis
```

API (port 4000) :

```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate dev
npm run start:dev
```

Données d'essai, facultatif. Le script refuse de tourner en production ou si un compte existe déjà. Il crée le compte `dev@fleet.local` / `dev-password-123` (modifiable via `SEED_EMAIL` et `SEED_PASSWORD`) avec quatre camions et quelques mois d'historique :

```bash
npm run prisma:seed
```

Frontend (port 3000), dans un autre terminal :

```bash
cd frontend
npm install
npm run dev
```

Le navigateur ne parle jamais directement à l'API : le serveur Next.js l'appelle avec le jeton stocké dans un cookie `httpOnly`. L'adresse de l'API se règle avec `API_URL` (par défaut `http://localhost:4000/api/v1`).

## Variables d'environnement

| Variable | Où | Rôle |
| --- | --- | --- |
| `DATABASE_URL` | API | Connexion PostgreSQL |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | API | File BullMQ pour le scan des échéances |
| `JWT_SECRET` | API | Obligatoire, 32 caractères minimum en production |
| `JWT_EXPIRES_IN` | API | Durée de session, `7d` par défaut |
| `CORS_ORIGIN` | API | Origines autorisées, séparées par des virgules |
| `API_URL` | Frontend | Adresse de l'API côté serveur |
| `COOKIE_SECURE` | Frontend | `false` uniquement pour un accès HTTP hors localhost |

## Tests

```bash
cd backend
npm run typecheck
npm run test:unit
```

Les tests de bout en bout tournent sur une base dédiée, dont le nom doit contenir `test` : elle est réinitialisée à chaque lancement.

```bash
DATABASE_URL=postgresql://fleet_admin:fleet_secret_password@localhost:5432/fleet_test npm run test:e2e
```

Frontend :

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

La CI GitHub Actions (`.github/workflows/ci.yml`) lance tout cela à chaque push.

## Structure

```text
backend/
  prisma/              schéma, migrations, données d'essai
  src/modules/
    auth/              compte propriétaire, connexion, JWT
    vehicle/           véhicules, statut, export CSV
    maintenance/       relevés km, entretiens planifiés, bons, scan BullMQ
    fuel/              pleins et consommation
    driver/            chauffeurs
    analytics/         synthèse, coûts mensuels et par véhicule
  test/                tests de bout en bout
frontend/
  src/app/(auth)/      connexion et création du compte
  src/app/(app)/       tableau de bord, véhicules, bons, carburant, chauffeurs
  src/app/actions/     Server Actions
  src/components/      plaque, formulaires, graphique, statuts
  src/lib/             client API, session, formatage
```

## Licence

MIT
