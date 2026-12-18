import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import bcrypt from "bcryptjs"
import { Prisma } from "@prisma/client"
import { hitRateLimit } from "../lib/rate-limit"
import { invalidateUserState } from "../middleware/auth"
import { deleteUserUploads } from "../lib/uploads"
import { stripe } from "../lib/stripe"
import { audit } from "../lib/audit"

const router = Router()

const onboardingSchema = z.object({
  goal: z.string().optional(),
  sector: z.string().optional(),
  hoursPerWeek: z.string().optional(),
  schedule: z.string().optional(),
  level: z.string().optional(),
  stack: z.string().optional(),
})

// Réponses du wizard d'onboarding — sauvegardées sur le profil pour
// recommandation de track et personnalisation.
router.post("/onboarding", authMiddleware, async (req, res) => {
  try {
    const parsed = onboardingSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides" })
      return
    }

    const { hoursPerWeek, ...rest } = parsed.data
    const weeklyHours = hoursPerWeek ? parseInt(hoursPerWeek, 10) : undefined

    await db.user.update({
      where: { id: req.user!.userId },
      data: {
        onboardingData: parsed.data,
        ...(weeklyHours && !isNaN(weeklyHours) ? { weeklyHours } : {}),
      },
    })

    res.json({ success: true })
  } catch (err) {
    logger.error("[users] onboarding failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── Visibilité du profil (consentement) ─────────────────────────────────────
// Le profil n'est public (/profil/:id) et visible des recruteurs que si l'apprenant l'a explicitement accepté.
const visibilitySchema = z.object({ isPublicProfile: z.boolean() })

router.patch("/profile-visibility", authMiddleware, async (req, res) => {
  try {
    const parsed = visibilitySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    await db.user.update({ where: { id: req.user!.userId }, data: { isPublicProfile: parsed.data.isPublicProfile } })
    res.json({ success: true, isPublicProfile: parsed.data.isPublicProfile })
  } catch (err) {
    logger.error("[users] profile-visibility failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── RGPD : export des données personnelles (portabilité) ────────────────────
router.get("/me/export", authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.userId
    const limiter = await hitRateLimit({ identifier: `data-export:${userId}`, limit: 3, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de demandes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const [user, enrollments, submissions, certificates, artifacts, supportTickets, notifications, applications, internships, forumPosts, trackRequests, reviews] =
      await Promise.all([
        db.user.findUnique({
          where: { id: userId },
          select: {
            id: true, email: true, emailVerified: true, name: true, firstName: true, lastName: true, role: true, language: true,
            city: true, timezone: true, currentJob: true, weeklyHours: true, onboardingData: true, isPublicProfile: true, createdAt: true,
          },
        }),
        db.enrollment.findMany({ where: { userId }, include: { gpa: true, seriousnessScore: true, moduleProgresses: true } }),
        db.submission.findMany({ where: { userId } }),
        db.certificate.findMany({ where: { userId } }),
        db.artifact.findMany({ where: { userId } }),
        db.supportTicket.findMany({ where: { userId } }),
        db.notification.findMany({ where: { userId } }),
        db.jobApplication.findMany({ where: { userId } }),
        db.internship.findMany({ where: { userId } }),
        db.forumPost.findMany({ where: { userId } }),
        db.trackRequest.findMany({ where: { userId } }),
        db.review.findMany({ where: { learnerId: userId } }),
      ])

    res.setHeader("Content-Disposition", 'attachment; filename="learning-os-export.json"')
    res.setHeader("Cache-Control", "no-store")
    res.json({
      exportedAt: new Date().toISOString(),
      user,
      enrollments,
      submissions,
      certificates,
      artifacts,
      supportTickets,
      notifications,
      applications,
      internships,
      forumPosts,
      trackRequests,
      reviews,
    })
  } catch (err) {
    logger.error("[users] export failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// ─── RGPD : suppression du compte (droit à l'effacement) ─────────────────────
// Le compte est anonymisé plutôt que supprimé : les relations pédagogiques (certificats, scores) restent
// cohérentes, mais plus aucune donnée permettant d'identifier la personne n'est conservée.
const deleteSchema = z.object({
  password: z.string().optional(),
  confirm: z.literal("SUPPRIMER"),
})

router.delete("/me", authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.userId
    const limiter = await hitRateLimit({ identifier: `account-delete:${userId}`, limit: 5, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tentatives. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = deleteSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: 'Confirme la suppression en envoyant confirm: "SUPPRIMER".' })
      return
    }
    if (["ADMIN", "SUPER_ADMIN"].includes(req.user!.role)) {
      res.status(403).json({ error: "Un compte administrateur doit être supprimé par un autre super administrateur." })
      return
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, accounts: { select: { provider: true, access_token: true } } },
    })
    if (!user) {
      res.status(404).json({ error: "Compte introuvable." })
      return
    }

    // Compte avec mot de passe : on le redemande (un token volé ne doit pas suffire à effacer un compte).
    const credentials = user.accounts.find((a) => a.provider === "credentials")
    if (credentials?.access_token) {
      const ok = parsed.data.password ? await bcrypt.compare(parsed.data.password, credentials.access_token) : false
      if (!ok) {
        res.status(403).json({ error: "Mot de passe incorrect." })
        return
      }
    }

    // Abonnement Stripe : on l'annule avant d'anonymiser l'email, sinon la facturation continuerait.
    if (stripe) {
      try {
        const customers = await stripe.customers.list({ email: user.email, limit: 10 })
        for (const customer of customers.data) {
          const subs = await stripe.subscriptions.list({ customer: customer.id, status: "active", limit: 20 })
          for (const sub of subs.data) await stripe.subscriptions.cancel(sub.id)
        }
      } catch (err) {
        logger.error("[users] stripe cancel failed", { userId, error: err instanceof Error ? err.message : String(err) })
        res.status(502).json({ error: "Impossible d'annuler ton abonnement pour le moment. Réessaie ou contacte le support." })
        return
      }
    }

    await deleteUserUploads(userId)

    await db.$transaction([
      db.account.deleteMany({ where: { userId } }),
      db.session.deleteMany({ where: { userId } }),
      db.pushSubscription.deleteMany({ where: { userId } }),
      db.notification.deleteMany({ where: { userId } }),
      db.artifact.deleteMany({ where: { userId } }),
      db.aiUsageEvent.deleteMany({ where: { userId } }),
      db.emailEvent.deleteMany({ where: { userId } }),
      db.trackRequest.deleteMany({ where: { userId } }),
      db.supportTicket.deleteMany({ where: { userId } }),
      db.forumPost.updateMany({ where: { userId }, data: { content: "[supprimé]", isDeleted: true } }),
      db.user.update({
        where: { id: userId },
        data: {
          email: `deleted-${userId}@deleted.invalid`,
          emailVerified: null,
          name: "Compte supprimé",
          firstName: null,
          lastName: null,
          avatarUrl: null,
          city: null,
          currentJob: null,
          weeklyHours: null,
          onboardingData: Prisma.DbNull,
          isActive: false,
          isPublicProfile: false,
          companyId: null,
        },
      }),
    ])

    invalidateUserState(userId)
    audit(req, "account.deleted", { userId })
    res.clearCookie("auth-token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
    })
    res.json({ success: true })
  } catch (err) {
    logger.error("[users] delete failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
