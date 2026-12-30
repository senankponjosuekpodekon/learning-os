import { appUrl } from "../lib/urls"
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
    const appUrlValue = appUrl()

    // Bypass test : DISABLE_PAYMENT=true → enrollment direct sans Stripe.
    // Garde-fou : ce bypass donne un accès gratuit — il est ignoré en production, même si la variable est définie.
    if (process.env.DISABLE_PAYMENT === "true" && process.env.NODE_ENV === "production") {
      logger.error("[STRIPE] DISABLE_PAYMENT=true ignoré en production")
    }
    if (process.env.DISABLE_PAYMENT === "true" && process.env.NODE_ENV !== "production") {
      await enrollInTrack(req.user!.userId, trackId ?? null)
      logger.info("[STRIPE] Paiement bypassé (DISABLE_PAYMENT)", { userId: req.user!.userId, trackId })
      res.json({ url: `${appUrlValue}/dashboard?payment=success` })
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
      // Propagé sur la subscription : permet de retrouver le userId dans les
      // events customer.subscription.* / invoice.* qui ne portent pas les
      // metadata de la checkout session.
      subscription_data: {
        metadata: {
          userId: req.user!.userId,
          plan,
          trackId: trackId ?? "",
        },
      },
      line_items: [
        {
          price_data: {
            currency: "eur",
            product_data: {
              name: planConfig.name,
              description: "Accès illimité à tous les modules, IA Review, certificat inclus.",
              images: [`${appUrlValue}/og-image.png`],
            },
            unit_amount: planConfig.amount,
            recurring: { interval: planConfig.interval },
          },
          quantity: 1,
        },
      ],
      success_url: `${appUrlValue}/dashboard?payment=success`,
      cancel_url: `${appUrlValue}/pricing?payment=cancelled`,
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
        const session = event.data.object as { metadata?: Record<string, string>; payment_status?: string }
        const { userId, trackId } = session.metadata ?? {}
        if (!userId) break
        // Une session non payée (paiement différé/en attente) ne donne pas accès.
        if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") {
          logger.warn("[STRIPE] Checkout terminé mais non payé — ignoré", { userId, status: session.payment_status })
          break
        }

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
        const sub = event.data.object as { metadata?: Record<string, string> }
        const userId = sub.metadata?.userId
        if (userId) {
          const updated = await db.enrollment.updateMany({
            where: { userId, isActive: true },
            data: { isActive: false },
          })
          logger.info("[STRIPE] Abonnement annulé — enrollments désactivés", { userId, count: updated.count })
        } else {
          logger.warn("[STRIPE] Abonnement annulé sans userId en metadata — enrollment non désactivé")
        }
        break
      }

      case "invoice.payment_failed": {
        // L'invoice ne porte pas userId directement — on remonte à la
        // subscription qui a reçu les metadata à la création du checkout.
        const invoice = event.data.object as { subscription?: string | { id: string } | null }
        const subId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id
        let userId: string | undefined
        if (subId && stripe) {
          const sub = await stripe.subscriptions.retrieve(subId).catch(() => null)
          userId = sub?.metadata?.userId
        }
        if (userId) {
          // Échec de paiement : on suspend l'accès (Stripe retentera le prélèvement ;
          // si la subscription finit annulée, customer.subscription.deleted confirme).
          const updated = await db.enrollment.updateMany({
            where: { userId, isActive: true },
            data: { isActive: false },
          })
          logger.warn("[STRIPE] Paiement échoué — enrollments suspendus", { userId, count: updated.count })
        }
        break
      }

      case "invoice.payment_succeeded": {
        // Réactivation après suspension pour échec de paiement (retry Stripe OK).
        const invoice = event.data.object as { subscription?: string | { id: string } | null }
        const subId = typeof invoice.subscription === "string" ? invoice.subscription : invoice.subscription?.id
        if (subId && stripe) {
          const sub = await stripe.subscriptions.retrieve(subId).catch(() => null)
          const userId = sub?.metadata?.userId
          // On ne réactive que si l'abonnement est réellement actif (évite qu'un événement tardif
          // ou rejoué réactive l'accès d'un abonnement déjà annulé).
          if (userId && sub?.status === "active") {
            const updated = await db.enrollment.updateMany({
              where: { userId, isActive: false },
              data: { isActive: true },
            })
            if (updated.count > 0) {
              logger.info("[STRIPE] Paiement reçu — enrollments réactivés", { userId, count: updated.count })
            }
          }
        }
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
  // Un compte désactivé (modération) ou supprimé ne doit jamais être réactivé par un paiement.
  const owner = await db.user.findUnique({ where: { id: userId }, select: { isActive: true } })
  if (!owner?.isActive) {
    logger.warn("[STRIPE] Paiement pour un compte inactif ou inconnu — enrollment ignoré", { userId })
    return null
  }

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
