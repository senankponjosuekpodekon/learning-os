import { setAuthCookie, clearAuthCookie } from "../lib/auth-cookie"
import { Router } from "express"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { db } from "../lib/db"
import { signToken, signResetToken, verifyResetToken, signEmailVerifyToken, verifyEmailVerifyToken, passwordFingerprint } from "../lib/jwt"
import { passport } from "../lib/passport"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { sendPasswordResetEmail, sendEmailVerificationEmail } from "../lib/email"
import { clientIp } from "../lib/client-ip"
import { consumeOAuthCode, createOAuthCode } from "../lib/oauth-code"
import { safeRedirectPath } from "../lib/redirect"

declare module "express-session" {
  interface SessionData {
    redirectTo?: string
  }
}

const router = Router()

// Hash bcrypt (coût 12) d'une valeur aléatoire jetée — sert uniquement à égaliser le temps de réponse.
const DUMMY_BCRYPT_HASH = bcrypt.hashSync("dummy-password-for-timing", 12)

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

const registerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(8),
  currentJob: z.string().optional().nullable(),
  weeklyHours: z.string().optional().nullable(),
  language: z.enum(["FR", "EN"]).default("FR"),
  trackType: z.string().optional().nullable(),
  funding: z.string().optional().nullable(),
})

router.post("/login", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `login:${clientIp(req)}`, limit: 10, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Email ou mot de passe invalide" })
      return
    }

    const { email, password } = parsed.data

    // Limite par compte en plus de la limite par IP : un attaquant qui change d'IP
    // ne peut pas bruteforcer indéfiniment le même email.
    const accountLimiter = await hitRateLimit({ identifier: `login-account:${email.toLowerCase()}`, limit: 20, windowMs: 15 * 60_000 })
    if (!accountLimiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${accountLimiter.retryAfter}s.` })
      return
    }

    const user = await db.user.findUnique({
      where: { email },
      include: { accounts: { where: { provider: "credentials" } } },
    })

    // Comparaison factice quand le compte n'existe pas : le temps de réponse ne révèle pas l'existence de l'email.
    if (!user || !user.isActive) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH)
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const account = user.accounts[0]
    if (!account?.access_token) {
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH)
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const valid = await bcrypt.compare(password, account.access_token)
    if (!valid) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const token = signToken({ userId: user.id, email: user.email, role: user.role })

    // Cookie httpOnly sur le domaine API — même pattern que le callback Google.
    setAuthCookie(res, token)

    logger.info("[auth] login success", { userId: user.id })

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        companyId: user.companyId,
      },
    })
  } catch (err) {
    logger.error("[auth] login failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

router.post("/register", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `register:${clientIp(req)}`, limit: 5, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Champs requis manquants ou invalides." })
      return
    }

    const { firstName, lastName, email, password, currentJob, weeklyHours, language } = parsed.data

    const existing = await db.user.findUnique({ where: { email } })
    if (existing) {
      res.status(409).json({ error: "Un compte existe déjà avec cet email." })
      return
    }

    const hashedPassword = await bcrypt.hash(password, 12)

    const user = await db.user.create({
      data: {
        email,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        currentJob: currentJob || null,
        weeklyHours: weeklyHours ? parseInt(weeklyHours) : null,
        language,
        accounts: {
          create: {
            type: "credentials",
            provider: "credentials",
            providerAccountId: email,
            access_token: hashedPassword,
          },
        },
      },
    })

    logger.info("[auth] register success", { userId: user.id })

    // Vérification d'email : prouve que l'adresse appartient à la personne qui s'inscrit.
    const appUrl = process.env.APP_URL ?? "http://localhost:3000"
    const verifyUrl = `${appUrl}/auth/verify-email?token=${encodeURIComponent(signEmailVerifyToken({ userId: user.id, email: user.email }))}`
    void sendEmailVerificationEmail({ to: user.email, name: user.name, verifyUrl, userId: user.id }).catch((err) =>
      logger.error("[auth] verification email failed", { error: err instanceof Error ? err.message : String(err) })
    )

    res.status(201).json({ success: true, userId: user.id })
  } catch (err) {
    logger.error("[auth] register failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/logout", (_req, res) => {
  clearAuthCookie(res)
  res.json({ ok: true })
})

// Échange du code à usage unique (renvoyé par le callback Google) contre le JWT.
const exchangeSchema = z.object({ code: z.string().min(1).max(200) })

router.post("/oauth/exchange", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `oauth-exchange:${clientIp(req)}`, limit: 30, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }
    const parsed = exchangeSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Code invalide." })
      return
    }
    const token = await consumeOAuthCode(parsed.data.code)
    if (!token) {
      res.status(400).json({ error: "Code invalide ou expiré." })
      return
    }
    setAuthCookie(res, token)
    res.json({ token })
  } catch (err) {
    logger.error("[auth] oauth exchange failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

router.get(
  "/google",
  (req, res, next) => {
    req.session.redirectTo = safeRedirectPath(req.query.redirectTo)
    next()
  },
  passport.authenticate("google", { scope: ["profile", "email"] })
)

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000"

router.get(
  "/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${process.env.APP_URL ?? "http://localhost:3000"}/auth/error?error=google`,
    session: true,
  }),
  async (req, res) => {
    try {
      const user = req.user
      if (!user) {
        res.redirect(`${appUrl()}/auth/error?error=google_no_user`)
        return
      }

      const dbUser = await db.user.findUnique({ where: { id: user.userId } })
      if (!dbUser) {
        res.redirect(`${appUrl()}/auth/error?error=google_user_not_found`)
        return
      }

      const token = signToken({ userId: dbUser.id, email: dbUser.email, role: dbUser.role })
      const isProd = process.env.NODE_ENV === "production"
      res.cookie("auth-token", token, {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      })

      const isNew = Date.now() - new Date(dbUser.createdAt).getTime() < 10_000
      const redirectTo = safeRedirectPath(req.session.redirectTo)
      req.session.redirectTo = undefined

      // Redirect absolu vers le frontend — la page /auth/callback pose le cookie
      // auth-token sur le domaine frontend (requis pour les server components).
      const target = isNew ? "/onboarding" : redirectTo
      const code = await createOAuthCode(token)
      res.redirect(`${appUrl()}/auth/callback?code=${encodeURIComponent(code)}&redirectTo=${encodeURIComponent(target)}`)
    } catch (err) {
      logger.error("[auth][google] callback failed", { error: err instanceof Error ? err.message : String(err) })
      res.redirect(`${appUrl()}/auth/error?error=google_callback`)
    }
  }
)

export default router
