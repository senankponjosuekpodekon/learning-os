import { Router } from "express"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { db } from "../lib/db"
import { signToken, signResetToken, verifyResetToken } from "../lib/jwt"
import { passport } from "../lib/passport"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { sendPasswordResetEmail } from "../lib/email"

declare module "express-session" {
  interface SessionData {
    redirectTo?: string
  }
}

function clientIp(req: { headers: Record<string, string | string[] | undefined> }): string {
  const fwd = req.headers["x-forwarded-for"]
  if (typeof fwd === "string") return fwd.split(",")[0]?.trim() ?? "unknown"
  return "unknown"
}

const router = Router()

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

    const user = await db.user.findUnique({
      where: { email },
      include: { accounts: { where: { provider: "credentials" } } },
    })

    if (!user || !user.isActive) {
      res.status(401).json({ error: "Email ou mot de passe incorrect" })
      return
    }

    const account = user.accounts[0]
    if (!account?.access_token) {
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
    const isProd = process.env.NODE_ENV === "production"
    res.cookie("auth-token", token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })

    logger.info("[auth] login success", { userId: user.id, email: user.email })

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

    logger.info("[auth] register success", { userId: user.id, email: user.email })
    res.status(201).json({ success: true, userId: user.id })
  } catch (err) {
    logger.error("[auth] register failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/logout", (_req, res) => {
  res.clearCookie("auth-token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  })
  res.json({ ok: true })
})

router.get("/dashboard", authMiddleware, async (req, res) => {
  res.json({
    message: "Données dashboard",
    user: req.user,
    stats: { completedModules: 0, gpa: 0 },
  })
})

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await db.user.findUnique({
      where: { id: req.user?.userId },
      select: { id: true, email: true, name: true, role: true, companyId: true },
    })

    if (!user) {
      res.status(404).json({ error: "User not found" })
      return
    }

    res.json({ user })
  } catch (err) {
    logger.error("[auth] /me failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

const forgotPasswordSchema = z.object({
  email: z.string().email(),
})

router.post("/forgot-password", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `forgot-password:${clientIp(req)}`, limit: 5, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = forgotPasswordSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Email invalide." })
      return
    }

    const { email } = parsed.data
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    })

    if (!user) {
      // On renvoie quand même un succès pour ne pas divulguer l'existence du compte.
      res.json({ success: true })
      return
    }

    const resetToken = signResetToken({ userId: user.id, email: user.email })
    const appUrl = process.env.APP_URL ?? "http://localhost:3000"
    const resetUrl = `${appUrl}/auth/reset-password?token=${encodeURIComponent(resetToken)}`

    const result = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      userId: user.id,
    })

    if (!result.success) {
      res.status(503).json({ error: "Impossible d'envoyer l'email. Réessaie plus tard." })
      return
    }

    res.json({ success: true })
  } catch (err) {
    logger.error("[auth] forgot-password failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8),
})

router.post("/reset-password", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `reset-password:${clientIp(req)}`, limit: 5, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = resetPasswordSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides. Le mot de passe doit faire au moins 8 caractères." })
      return
    }

    let payload: { userId: string; email: string; type: string }
    try {
      payload = verifyResetToken(parsed.data.token) as { userId: string; email: string; type: string }
      if (payload.type !== "password-reset") throw new Error("Invalid token type")
    } catch {
      res.status(400).json({ error: "Lien de réinitialisation invalide ou expiré." })
      return
    }

    const user = await db.user.findUnique({
      where: { id: payload.userId },
      include: { accounts: { where: { provider: "credentials" } } },
    })

    if (!user || user.email !== payload.email) {
      res.status(400).json({ error: "Lien de réinitialisation invalide." })
      return
    }

    const account = user.accounts[0]
    if (!account) {
      res.status(400).json({ error: "Ce compte ne peut pas réinitialiser son mot de passe." })
      return
    }

    const hashedPassword = await bcrypt.hash(parsed.data.password, 12)
    await db.account.update({
      where: { id: account.id },
      data: { access_token: hashedPassword },
    })

    logger.info("[auth] password reset success", { userId: user.id })
    res.json({ success: true })
  } catch (err) {
    logger.error("[auth] reset-password failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

router.get(
  "/google",
  (req, res, next) => {
    const redirectTo = typeof req.query.redirectTo === "string" ? req.query.redirectTo : "/dashboard"
    req.session.redirectTo = redirectTo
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
      const redirectTo = (req.session.redirectTo as string | undefined) || "/dashboard"
      req.session.redirectTo = undefined

      // Redirect absolu vers le frontend — la page /auth/callback pose le cookie
      // auth-token sur le domaine frontend (requis pour les server components).
      const target = isNew ? "/onboarding" : redirectTo
      res.redirect(`${appUrl()}/auth/callback?token=${encodeURIComponent(token)}&redirectTo=${encodeURIComponent(target)}`)
    } catch (err) {
      logger.error("[auth][google] callback failed", { error: err instanceof Error ? err.message : String(err) })
      res.redirect(`${appUrl()}/auth/error?error=google_callback`)
    }
  }
)

export default router
