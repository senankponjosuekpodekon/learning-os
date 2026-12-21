import { verifyTotp, decryptSecret } from "../lib/totp"
import { setAuthCookie, clearAuthCookie } from "../lib/auth-cookie"
import { Router } from "express"
import bcrypt from "bcryptjs"
import { z } from "zod"
import { db } from "../lib/db"
import { signToken, signResetToken, verifyResetToken, signEmailVerifyToken, verifyEmailVerifyToken, passwordFingerprint } from "../lib/jwt"
import { passport } from "../lib/passport"
import { authMiddleware, invalidateUserState } from "../middleware/auth"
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
  totp: z.string().optional(),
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

    const { email, password, totp } = parsed.data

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

    // Double authentification (TOTP) : vérifiée après le mot de passe, avec la même limite de tentatives par compte.
    if (user.totpEnabledAt && user.totpSecret) {
      if (!totp) {
        res.status(401).json({ error: "Code de double authentification requis.", twoFactorRequired: true })
        return
      }
      const step = verifyTotp(decryptSecret(user.totpSecret), totp, user.totpLastStep)
      if (step === null) {
        res.status(401).json({ error: "Code de double authentification incorrect.", twoFactorRequired: true })
        return
      }
      await db.user.update({ where: { id: user.id }, data: { totpLastStep: step } })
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

/** Invalide tous les JWT émis avant maintenant (précision à la seconde, comme `iat`). */
async function revokeSessions(userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { sessionsValidAfter: new Date(Math.floor(Date.now() / 1000) * 1000) } })
  invalidateUserState(userId)
}

router.post("/logout-all", authMiddleware, async (req, res) => {
  await revokeSessions(req.user!.userId)
  clearAuthCookie(res)
  res.json({ ok: true })
})

router.post("/logout", (_req, res) => {
  clearAuthCookie(res)
  res.json({ ok: true })
})

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await db.user.findUnique({
      where: { id: req.user?.userId },
      select: { id: true, email: true, name: true, role: true, companyId: true, isPublicProfile: true, emailVerified: true },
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
      select: {
        id: true,
        email: true,
        name: true,
        accounts: { where: { provider: "credentials" }, select: { access_token: true }, take: 1 },
      },
    })

    const passwordHash = user?.accounts[0]?.access_token
    if (!user || !passwordHash) {
      // On renvoie quand même un succès pour ne pas divulguer l'existence du compte
      // (ni le fait qu'il n'a pas de mot de passe, ex. compte Google seul).
      res.json({ success: true })
      return
    }

    const resetToken = signResetToken({ userId: user.id, email: user.email, fp: passwordFingerprint(passwordHash) })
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

    let payload: { userId: string; email: string; fp: string }
    try {
      payload = verifyResetToken(parsed.data.token)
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

    // Usage unique : le token n'est valide que tant que le mot de passe n'a pas changé depuis son émission.
    if (payload.fp !== passwordFingerprint(account.access_token)) {
      res.status(400).json({ error: "Lien de réinitialisation invalide ou déjà utilisé." })
      return
    }

    const hashedPassword = await bcrypt.hash(parsed.data.password, 12)
    await db.account.update({
      where: { id: account.id },
      data: { access_token: hashedPassword },
    })
    // Un changement de mot de passe révoque toutes les sessions existantes.
    await revokeSessions(user.id)

    logger.info("[auth] password reset success", { userId: user.id })
    res.json({ success: true })
  } catch (err) {
    logger.error("[auth] reset-password failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

const verifyEmailSchema = z.object({ token: z.string().min(1) })

router.post("/verify-email", async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `verify-email:${clientIp(req)}`, limit: 20, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }
    const parsed = verifyEmailSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Lien invalide." })
      return
    }
    let payload: { userId: string; email: string }
    try {
      payload = verifyEmailVerifyToken(parsed.data.token)
    } catch {
      res.status(400).json({ error: "Lien de vérification invalide ou expiré." })
      return
    }
    const user = await db.user.findUnique({ where: { id: payload.userId }, select: { id: true, email: true, emailVerified: true } })
    if (!user || user.email !== payload.email) {
      res.status(400).json({ error: "Lien de vérification invalide." })
      return
    }
    if (!user.emailVerified) {
      await db.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } })
    }
    res.json({ success: true })
  } catch (err) {
    logger.error("[auth] verify-email failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

// Renvoi du lien de vérification pour l'utilisateur connecté.
router.post("/resend-verification", authMiddleware, async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `resend-verification:${req.user!.userId}`, limit: 3, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de demandes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }
    const user = await db.user.findUnique({ where: { id: req.user!.userId }, select: { id: true, email: true, name: true, emailVerified: true } })
    if (!user || user.emailVerified) {
      res.json({ success: true })
      return
    }
    const appUrl = process.env.APP_URL ?? "http://localhost:3000"
    const verifyUrl = `${appUrl}/auth/verify-email?token=${encodeURIComponent(signEmailVerifyToken({ userId: user.id, email: user.email }))}`
    await sendEmailVerificationEmail({ to: user.email, name: user.name, verifyUrl, userId: user.id })
    res.json({ success: true })
  } catch (err) {
    logger.error("[auth] resend-verification failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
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
