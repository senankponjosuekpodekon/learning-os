import "dotenv/config"
import express from "express"
import session from "express-session"
import { RedisStore } from "connect-redis"
import cors from "cors"
import helmet from "helmet"
import compression from "compression"
import { db } from "./lib/db"
import { redis } from "./lib/redis"
import { logger } from "./lib/logger"
import { passport } from "./lib/passport"
import adminGenerateRouter from "./routes/adminGenerate"
import { guidedProjectsAdminRouter, guidedProjectsLearnerRouter } from "./routes/guidedProjects"
import adminRouter from "./routes/admin"
import authRouter from "./routes/auth"
import careerStudioRouter from "./routes/career-studio"
import catalogRouter from "./routes/catalog"
import certificateRouter from "./routes/certificate"
import companiesRouter from "./routes/companies"
import dashboardRouter from "./routes/dashboard"
import entryTestRouter from "./routes/entryTest"
import forumRouter from "./routes/forum"
import internshipsRouter from "./routes/internships"
import notificationsRouter from "./routes/notifications"
import offersRouter from "./routes/offers"
import pedagogueRouter from "./routes/pedagogue"
import portfolioRouter from "./routes/portfolio"
import promoEventsRouter from "./routes/promo-events"
import publicRouter from "./routes/public"
import pushRouter from "./routes/push"
import recommendationsRouter from "./routes/recommendations"
import recruiterRouter from "./routes/recruiter"
import reviewerRouter from "./routes/reviewer"
import reviewsRouter from "./routes/reviews"
import stripeRouter, { stripeWebhook } from "./routes/stripe"
import submissionsRouter from "./routes/submissions"
import supportRouter from "./routes/support"
import trackRequestsRouter from "./routes/track-requests"
import uploadsRouter from "./routes/uploads"
import usersRouter from "./routes/users"
import twoFactorRouter from "./routes/two-factor"

export const app = express()

const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)

app.use(helmet())
app.disable("x-powered-by")
app.set("trust proxy", 1)

app.use(
  cors({
    origin: (origin, callback) => {
      // Fail-closed en prod : une FRONTEND_URL mal configurée ne doit pas
      // ouvrir l'API credentialed à toutes les origines.
      if (allowedOrigins.length === 0) {
        return callback(null, process.env.NODE_ENV !== "production")
      }
      // Pas d'Origin = client non-browser (curl, server-to-server) — CORS
      // ne protège pas ces requêtes, l'auth JWT s'applique normalement.
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
  })
)

// Session + Passport ne servent qu'au flux OAuth Google (/api/auth/google*).
// Le scope à /api/auth évite un round-trip Redis sur chaque requête API.
const sessionSecret = process.env.SESSION_SECRET || process.env.JWT_SECRET || "dev-session-secret"
// Store Redis si dispo (sessions persistantes entre restarts) — sinon MemoryStore (dev only).
const sessionStore = redis
  ? new RedisStore({ client: redis, prefix: "sess:", ttl: 10 * 60 })
  : undefined
if (!sessionStore) {
  logger.warn("[session] REDIS_URL absent — MemoryStore utilisé (sessions perdues au restart).")
}
const sessionMiddleware = session({
  store: sessionStore,
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  name: "learning_os_session",
  cookie: {
    maxAge: 10 * 60 * 1000,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  },
})
app.use("/api/auth", sessionMiddleware, passport.initialize(), passport.session())

// Stripe webhook : body brut requis pour vérifier la signature
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook)

app.use(compression())
app.use(express.json({ limit: "1mb" }))
// Les fichiers uploadés (CV, pièces d'identité…) ne sont PAS servis en static :
// voir la route authentifiée GET /api/uploads/file/:userId/:filename.

app.get("/health", async (_req, res) => {
  try {
    const dbOk = await db.$queryRaw`SELECT 1 as health`.then(() => true)
    const redisOk = redis ? await redis.ping().then(() => true).catch(() => false) : null
    res.json({ ok: true, db: dbOk, redis: redisOk, timestamp: new Date().toISOString() })
  } catch (err) {
    logger.error("[HEALTH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(503).json({ ok: false, db: false, redis: false, timestamp: new Date().toISOString() })
  }
})

app.get("/api/health", async (_req, res) => {
  try {
    const dbOk = await db.$queryRaw`SELECT 1 as health`.then(() => true)
    const redisOk = redis ? await redis.ping().then(() => true).catch(() => false) : null
    res.json({ ok: true, db: dbOk, redis: redisOk, timestamp: new Date().toISOString() })
  } catch (err) {
    logger.error("[API_HEALTH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(503).json({ ok: false, db: false, redis: false, timestamp: new Date().toISOString() })
  }
})

app.use("/api/admin", guidedProjectsAdminRouter)
app.use("/api/admin", adminRouter)
app.use("/api/admin", adminGenerateRouter)
app.use("/api/projects", guidedProjectsLearnerRouter)
app.use("/api/auth", authRouter)
app.use("/api/career-studio", careerStudioRouter)
app.use("/api/catalog", catalogRouter)
app.use("/api/certificate", certificateRouter)
app.use("/api/companies", companiesRouter)
app.use("/api/dashboard", dashboardRouter)
app.use("/api/entry-test", entryTestRouter)
app.use("/api/forum", forumRouter)
app.use("/api/internships", internshipsRouter)
app.use("/api/notifications", notificationsRouter)
app.use("/api/offers", offersRouter)
app.use("/api/portfolio", portfolioRouter)
app.use("/api/pedagogue", pedagogueRouter)
app.use("/api/promo-events", promoEventsRouter)
app.use("/api/public", publicRouter)
app.use("/api/push", pushRouter)
app.use("/api/recommendations", recommendationsRouter)
app.use("/api/recruiter", recruiterRouter)
app.use("/api/reviewer", reviewerRouter)
app.use("/api/reviews", reviewsRouter)
app.use("/api/stripe", stripeRouter)
app.use("/api/submissions", submissionsRouter)
app.use("/api/support", supportRouter)
app.use("/api/track-requests", trackRequestsRouter)
app.use("/api/uploads", uploadsRouter)
app.use("/api/users", usersRouter)
app.use("/api/auth/2fa", twoFactorRouter)

// Error handler global : réponses JSON propres au lieu du HTML Express par défaut.
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  // Erreurs Multer (fichier trop gros, champ inattendu…)
  if (err && typeof err === "object" && "name" in err && err.name === "MulterError") {
    const code = (err as { code?: string }).code
    const status = code === "LIMIT_FILE_SIZE" ? 413 : 400
    res.status(status).json({
      error: code === "LIMIT_FILE_SIZE" ? "Fichier trop volumineux." : "Upload invalide.",
    })
    return
  }
  logger.error("[UNHANDLED]", { error: err instanceof Error ? err.message : String(err) })
  res.status(500).json({ error: "Erreur serveur." })
})
