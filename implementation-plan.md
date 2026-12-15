# Plan d'implémentation vérifié — Learning OS

- **Dépendances** : installer `frontend` et `backend` avec `npm install`.
- **Validation** : `cd frontend && npx tsc --noEmit`, `cd frontend && npm run build`, `cd backend && npx tsc --noEmit`.
- **Prisma** : le backend copie le schéma racine avant `prisma generate` via `npm run prisma:generate`.
- **Tests** : `cd backend && npm test` nécessite PostgreSQL ; le CI fournit le service Postgres.

Les changements de cette session ajoutent les modèles guided projects/jobs, la moulinette durcie, les routes de progression/checks et l'interface split-screen MVP.