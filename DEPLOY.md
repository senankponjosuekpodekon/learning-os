# Déploiement de Learning OS (VPS)

Architecture : **backend Express** sur le VPS (Docker, `deploy/vps/`) et **frontend Next.js** (Vercel ou VPS), chacun sur son propre domaine personnalisé en HTTPS ; PostgreSQL dans un conteneur voisin.

```
Navigateur ──► https://app.<ton-domaine>   (frontend Next.js)
           └─► https://api.<ton-domaine>   (backend Express) ──► PostgreSQL
```

Le backend est déployé par `deploy/vps/` (`docker-compose.yml`, `deploy.sh`) et l'image est publiée par `.github/workflows/build-and-push.yml` après CI verte.
Exploitation (sauvegardes, pare-feu, DNS email, surveillance) : voir `deploy/vps/HARDENING.md` et `deploy/vps/EMAIL-DNS.md`.

---

## URLs : qui est quoi (source d'erreur n° 1)

Remplace `app.exemple.com` et `api.exemple.com` par tes vrais domaines.

| Variable | Où | Valeur | Sert à |
|---|---|---|---|
| `APP_URL` | backend | `https://app.exemple.com` (**le FRONTEND**) | liens des emails, redirections Stripe et Google, URL de vérification des certificats |
| `FRONTEND_URL` | backend | `https://app.exemple.com` (plusieurs origines possibles, séparées par des virgules) | liste blanche CORS + contrôle d'origine anti-CSRF |
| `BACKEND_URL` | backend | `https://api.exemple.com` | callback Google : `https://api.exemple.com/api/auth/google/callback` |
| `NEXT_PUBLIC_API_URL` | frontend (au **build**) | `https://api.exemple.com` | appels API du navigateur, rewrite proxy |
| `NEXT_PUBLIC_APP_URL` | frontend (au **build**) | `https://app.exemple.com` | sitemap, robots, balises SEO, canonical |

À retenir :
- `APP_URL` désigne le **frontend**, pas l'API (l'ancienne version de ce guide disait l'inverse).
- Les variables `NEXT_PUBLIC_*` sont figées au build : après un changement de domaine, **reconstruire** le frontend.
- Console Google (OAuth) : URI de redirection autorisée = `BACKEND_URL` + `/api/auth/google/callback`, origine JavaScript = `APP_URL`.
- Stripe : endpoint webhook = `https://api.exemple.com/api/stripe/webhook`.
- Au démarrage en production, le backend écrit une erreur dans les logs si une de ces URLs est absente, locale (`localhost`) ou issue de l'ancien hébergement (`onrender.com`, `vercel.app`).
- Cookie httpOnly : voir « Mode proxy » dans le README (`NEXT_PUBLIC_API_PROXY=true` + `AUTH_COOKIE_SAMESITE=lax`).

## Vérification après déploiement

- `https://api.exemple.com/health` → `{"ok":true,…}` (la route `/api/health` existe aussi).
- `https://app.exemple.com/` → landing page ; `https://app.exemple.com/robots.txt` et `/sitemap.xml` pointent vers ton domaine.
- Inscription → email de vérification avec un lien vers `app.exemple.com` ; connexion Google → retour sur `app.exemple.com`.
- Un paiement test Stripe revient sur `app.exemple.com/dashboard?payment=success`.

## Variables d'environnement du backend

| Variable | Requis | Description |
|---|---|---|
| `DATABASE_URL`, `DIRECT_URL` | ✅ | PostgreSQL |
| `JWT_SECRET` | ✅ | `openssl rand -hex 32` |
| `SESSION_SECRET` | ✅ | idem |
| `APP_URL`, `FRONTEND_URL`, `BACKEND_URL` | ✅ | voir tableau ci-dessus |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | ⬜ | connexion Google |
| `RESEND_API_KEY`, `EMAIL_FROM` | ⬜ | emails (domaine vérifié, voir `EMAIL-DNS.md`) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_ANNUAL` | ⬜ | paiements |
| `AI_PROVIDER`, `OPENAI_API_KEY` | ⬜ | IA ; `AI_GLOBAL_DAILY_LIMIT` plafond global |
| `REDIS_URL` | ⬜ | rate limiting partagé |
| `REQUIRE_2FA_FOR_ADMINS` | ⬜ | `true` une fois les 2FA admins configurées |
| `AUTH_COOKIE_SAMESITE` | ⬜ | `lax` en mode proxy |
| `MOULINETTE_USE_DOCKER`, `DOCKER_HOST` | ⬜ | sandbox de correction (proxy Docker du compose) |

Frontend : `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, optionnel `NEXT_PUBLIC_API_PROXY`.

## Local (Docker Compose)

```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up --build
```
Frontend http://localhost:3002 · Backend http://localhost:3000 · PostgreSQL 127.0.0.1:5432.

## CI/CD

- `.github/workflows/ci.yml` : type-check, lint, tests, audit des dépendances, build.
- `.github/workflows/build-and-push.yml` : build et publication de l'image backend, **uniquement si la CI est verte**.
- `deploy/vps/deploy.sh` : déploiement sur le VPS (voir `HARDENING.md` pour le retour arrière).
