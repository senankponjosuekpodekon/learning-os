import { Router } from "express"
import type { Request, Response } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { stripe, PLANS, type PlanKey } from "../lib/stripe"
import { sendWelcomeEmail } from "../lib/email"

const router = Router()

const checkoutSchema = z.object({
  plan: z.string().default("MONTHLY"),
  trackId: z.string().optional().nullable(),
})

router.post("/checkout", authMiddleware, async (req, res) => {
  try {
    const parsed = checkoutSchema.safeParse(req.body)
    const plan = (parsed.success ? parsed.data.plan : "MONTHLY") as PlanKey
    const trackId = parsed.success ? parsed.data.trackId : null
    const appUrl = process.env.APP_URL ?? "http://localhost:3000"

    // Bypass test : DISABLE_PAYMENT=true → enrollment direct sans Stripe.
    if (process.env.DISABLE_PAYMENT === "true") {
      await enrollInTrack(req.user!.userId, trackId ?? null)
      logger.info("[STRIPE] Paiement bypassé (DISABLE_PAYMENT)", { userId: req.user!.userId, trackId })
      res.json({ url: `${appUrl}/dashboard?payment=success` })
      return
    }

    if (!stripe) {
      res.status(503).json({ error: "Paiement désactivé (Stripe non configuré)." })
      return
    }

    const planConfig = PLANS[plan]
    if (!planConfig) {
      res.status(400).json({ error: "Plan inconnu." })
      return
    }

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      customer_email: req.user!.email ?? undefined,
      metadata: {
        userId: req.user!.userId,
        plan,
        trackId: trackId ?? "",
      },
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: planConfig.name,
              description: "Accès illimité à tous les modules, IA Review, certificat inclus.",
              images: [`${appUrl}/og-image.png`],
            },
            unit_amount: planConfig.amount,
            recurring: { interval: planConfig.interval },
          },
          quantity: 1,
        },
      ],
      success_url: `${appUrl}/dashboard?payment=success`,
      cancel_url: `${appUrl}/pricing?payment=cancelled`,
      locale: "fr",
      allow_promotion_codes: true,
    })

    res.json({ url: checkoutSession.url })
  } catch (err) {
    logger.error("[STRIPE_CHECKOUT]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur création session." })
  }
})

// ─── Webhook (body brut requis pour vérifier la signature) ────────────────────

export async function stripeWebhook(req: Request, res: Response) {
  const body = req.body
  const sig = req.headers["stripe-signature"]
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!sig || !webhookSecret || !stripe) {
    res.status(400).json({ error: "Signature manquante." })
    return
  }

  let event: { type: string; data: { object: Record<string, unknown> } }
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret) as unknown as {
      type: string
      data: { object: Record<string, unknown> }
    }
  } catch (err) {
    logger.error("[STRIPE_WEBHOOK] Signature invalide", { error: err instanceof Error ? err.message : String(err) })
    res.status(400).json({ error: "Signature invalide." })
    return
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as { metadata?: Record<string, string> }
        const { userId, trackId } = session.metadata ?? {}
        if (!userId) break

        const track = await enrollInTrack(userId, trackId ?? null)

        const welcomeUser = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, firstName: true } })
        const firstMod = track?.levels[0]?.modules[0]
        if (welcomeUser?.email && firstMod) {
          void sendWelcomeEmail({
            to: welcomeUser.email,
            name: welcomeUser.firstName ?? welcomeUser.name ?? "Apprenant",
            trackName: track?.name ?? "",
            firstModuleTitle: firstMod.title,
            firstModuleCode: firstMod.code,
          }).catch((err) => logger.error("[WELCOME_EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }))
        }

        logger.info("[STRIPE] Paiement confirmé", { userId, trackId: trackId ?? "none" })
        break
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as { customer: string }
        logger.info("[STRIPE] Abonnement annulé", { customerId: sub.customer })
        break
      }

      default:
        break
    }

    res.json({ received: true })
  } catch (err) {
    logger.error("[STRIPE_WEBHOOK_ERROR]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur traitement webhook." })
  }
}

function computeDeadline(from: Date): Date {
  const d = new Date(from)
  d.setHours(22, 42, 0, 0)
  if (d <= from) d.setDate(d.getDate() + 1)
  return d
}

// Crée l'enrollment + progression initiale pour un user sur un track.
// Partagé entre le webhook Stripe et le bypass DISABLE_PAYMENT.
// Idempotent : débloque le 1er module même si l'enrollment existe déjà
// (cas où l'enrollment a été créé avant que le track ait des modules).
// Retourne le track UNIQUEMENT pour un nouvel enrollment (email de bienvenue).
async function enrollInTrack(userId: string, trackId: string | null) {
  await db.user.update({
    where: { id: userId },
    data: { isActive: true },
  })

  if (!trackId) return null

  const track = await db.track.findUnique({
    where: { id: trackId },
    include: { levels: { orderBy: { order: "asc" }, take: 1, include: { modules: { where: { isPublished: true }, orderBy: { order: "asc" }, take: 1 } } } },
  })
  if (!track) return null

  // Enrollment : crée si absent.
  let created = false
  let enrollment = await db.enrollment.findUnique({
    where: { userId_trackId: { userId, trackId } },
  })
  if (!enrollment) {
    enrollment = await db.enrollment.create({
      data: { userId, trackId, isActive: true },
    })
    created = true

    await db.gPA.create({ data: { enrollmentId: enrollment.id, currentGpa: 0 } })
    await db.seriousnessScore.create({ data: { enrollmentId: enrollment.id } })

    // Lie le dernier entry test passé avant l'enrollment à cette track.
    await db.entryTest.updateMany({
      where: { userId, trackId: null, status: "COMPLETED" },
      data: { trackId },
    })
  }

  // Débloque le 1er module si aucune progression n'existe encore.
  const firstModule = track.levels[0]?.modules[0]
  if (firstModule) {
    await db.moduleProgress.upsert({
      where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId: firstModule.id } },
      update: {},
      create: {
        enrollmentId: enrollment.id,
        moduleId: firstModule.id,
        status: "UNLOCKED",
        unlockedAt: new Date(),
        deadline: computeDeadline(new Date()),
      },
    })
  }

  return created ? track : null
}

export default router
