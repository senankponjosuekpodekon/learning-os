<div align="center">

# Learning OS

Plateforme de reconversion pilotée par IA (Next.js 16, Prisma, PostgreSQL) inspirée des parcours Coding Academy. Le produit combine onboarding, modules pratiques, moulinette, suivi GPA/seriousness et outils admin/pédagogiques.

</div>

## Sommaire

1. [Stack & Architecture](#stack--architecture)
2. [Fonctionnalités principales](#fonctionnalités-principales)
3. [Prérequis & Installation](#prérequis--installation)
4. [Variables d'environnement](#variables-denvironnement)
5. [Commandes utiles](#commandes-utiles)
6. [Sécurité & Fiabilité](#sécurité--fiabilité)
7. [Tests & CI/CD](#tests--cicd)
8. [Roadmap / Sprints](#roadmap--sprints)

## Stack & Architecture

| Couche | Choix |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19 |
| UI | Tailwind CSS 4 + Radix + composants maison |
| Auth | NextAuth (JWT) avec Prisma Adapter |
| DB | PostgreSQL (Prisma ORM) |
| AI | Ollama local (qwen2.5-coder) + fallback OpenAI |
| Notifications temps réel | SSE custom |

Arborescence clé :

```
src/
  app/                # Routes Next.js (public + dashboard + admin)
  app/api/*           # Routes API (auth, modules, submissions, notifications…)
  lib/                # Services (auth, db, IA review, rate-limit…)
  components/         # Composants UI réutilisables
prisma/
  schema.prisma       # Modèle de données
  seed.ts             # Données d'exemple
```

## Fonctionnalités principales

- Onboarding + entry test avec scoring automatique
- Dashboard apprenant : modules, exercices, soumissions, IA review, notifications
- Admin : gestion promos, modules, offres entreprises, modération forum
- Suivi pédagogique : GPA, seriousness score, certificats auto
- IA review : génération de questions + scoring par Ollama/OpenAI
- Notifications temps réel (SSE) et feed apprenant
- Parcours public : `/about`, `/domains`, `/track/[slug]`, onboarding wizard `/onboarding` avec CTA vers test d'entrée
- SEO prêt pour prod : métadonnées Next 16, JSON-LD (Organisation + Program), sitemap dynamique (`/sitemap.xml`), robots.txt custom
- Vérification de certificats : page publique `/verify/[code]` (QR + partage direct) et API `GET /api/certificate/verify?code=LOS-XXXX` pour intégration externe

### Vérification & partage des certificats

1. **Génération** : l'apprenant déclenche `/api/certificate/generate` depuis son dashboard lorsqu'il dépasse le GPA requis. Le PDF inclut désormais un QR code renvoyant vers `/verify/[code]`.
2. **Page publique** : `/verify/[code]` affiche nom, parcours, GPA, score et date + boutons "Ouvrir" / "Copier" pour partager l'URL et le code.
3. **API JSON** :
   ```http
   GET /api/certificate/verify?code=LOS-ABCD-1234
   → {
        "verificationCode": "LOS-ABCD-1234",
        "holder": "Jane Doe",
        "track": "Product Engineer",
        "finalGpa": 16.4,
        "score": 82,
        "publicUrl": "https://learning-os.com/verify/LOS-ABCD-1234"
      }
   ```
4. **Dashboard** : chaque certificat possède les actions PDF / Vérifier / Copier. La carte d'éligibilité propose aussi un raccourci vers la page publique pour préparer les partages RH.

## Prérequis & Installation

1. **Prérequis** : Node.js 22+, npm, PostgreSQL 15+, (optionnel) Ollama pour l'IA locale.
2. **Cloner** le repo puis installer :
   ```bash
   npm install
   ```
3. **Configurer l'environnement** :
   ```bash
   cp env.example .env.local
   # remplir les variables (DB, NextAuth, Stripe, IA, etc.)
   ```
4. **Initialiser Prisma** :
   ```bash
   npx prisma generate
   npx prisma db push
   npm run seed   # facultatif pour données demo
   ```
5. **Lancer le projet** :
   ```bash
   npm run dev
   ```

## Variables d'environnement

Toutes les variables attendues sont documentées dans `env.example`. Principales catégories :

- **Base de données** : `DATABASE_URL`
- **Auth** : `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, credentials Google
- **Uploads & Emails** : `UPLOADTHING_TOKEN`, `RESEND_API_KEY`, `EMAIL_FROM`
- **Paiements** : `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- **IA** : `AI_PROVIDER`, `OLLAMA_URL` / `OLLAMA_MODEL`, `OPENAI_MODEL`, `OPENAI_API_KEY`
- **Divers** : `CHROME_PATH`, `NEXT_PUBLIC_APP_URL`

> Tip : générer `NEXTAUTH_SECRET` avec `openssl rand -base64 32`.

## Commandes utiles

| Commande | Description |
| --- | --- |
| `npm run dev` | Dev server Next.js |
| `npm run build` | Build production |
| `npm run start` | Lancer le build |
| `npm run lint` | ESLint (flat config Next 16) |
| `npm run type-check` | `tsc --noEmit` |
| `npm run test` | Tests unitaires Vitest |
| `npm run seed` | Peupler la base (dotenv + tsx) |

## Sécurité & Fiabilité

- Middleware global (`src/middleware.ts`) : protège `/dashboard` et `/admin` + redirections role-based
- Headers renforcés dans `next.config.ts` : `CSP`, `HSTS`, `Permissions-Policy`, `Referrer-Policy`
- Rate limiting en mémoire (`src/lib/rate-limit.ts`) appliqué sur `register`, `certificate`, `submissions`
- SEO / Accessibilité : JSON-LD injecté sur les pages publiques, sitemap Next 16 (`src/app/sitemap.ts`), robots.txt (`src/app/robots.txt`)
- Pages d'erreur globales (`error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx`)
- Validation des inputs via Prisma & schémas (ex. `registerSchema`)
- Secrets isolés dans `.env.local` (ne jamais committer)

## Tests & CI/CD

- Tests unitaires : Vitest (`src/lib/__tests__/review.test.ts`)
- Vérification certificats :
  - `src/lib/__tests__/certificate-verify-api.test.ts` (API JSON `/api/certificate/verify`)
  - `src/lib/__tests__/certificate-download-api.test.ts` (PDF `/api/certificate/[code]`)
  - `src/app/verify/[code]/page.test.tsx` (SSR render + fallback `notFound`)
- Qualité : `npm run lint`, `npm run type-check`, `npm run build`
- CI GitHub Actions : `.github/workflows/ci.yml` → installe deps, lance `type-check`, `build`, `lint`, `test`, synchronise Prisma avec Postgres ephemeral

## Roadmap / Sprints

Le fichier `todo.md` liste l'audit complet. Sprint 1 (sécurité & production) inclut :

1. Middleware rôle + authentification ✅
2. Pages d'erreur / not-found / loading ✅
3. Headers CSP/HSTS/Permissions ✅
4. README & env example documentés ✅
5. Rate limiting API critiques ✅
6. Prochaines étapes : `.env.example` à maintenir, README à enrichir selon les features ajoutées, et appliquer le rate limit aux autres routes sensibles (auth login, reviews…).

Pour les sprints suivants (pages publiques, certificats, admin complet, notifications, reviewer/pédagogue…), se référer à `todo.md` (sections 13+). Chaque sprint cible ~1 semaine d'implémentation.

---

Besoin d'aide ? Ouvrir une issue ou pinguer l'équipe Learning OS.
