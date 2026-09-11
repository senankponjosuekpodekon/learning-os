import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { stripe } from "@/lib/stripe"
import { db } from "@/lib/db"
import { sendWelcomeEmail } from "@/lib/email"
import type Stripe from "stripe"

/**
 * POST /api/stripe/webhook
 * Reçoit les events Stripe et active l'accès apprenant.
 * Configurer dans Stripe Dashboard : checkout.session.completed, customer.subscription.deleted
 */
async function _POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get("stripe-signature")
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

  if (!sig || !webhookSecret) {
    return NextResponse.json({ error: "Signature manquante." }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret)
  } catch (err) {
    console.error("[STRIPE_WEBHOOK] Signature invalide :", err)
    return NextResponse.json({ error: "Signature invalide." }, { status: 400 })
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session
        const { userId, trackId } = session.metadata ?? {}
        if (!userId) break

        // Activer l'utilisateur et créer l'enrollment si trackId fourni
        await db.user.update({
          where: { id: userId },
          data: { isActive: true },
        })

        let track: Awaited<ReturnType<typeof db.track.findUnique<{ where: { id: string }; include: { levels: { include: { modules: true } } } }>>> | null = null
        if (trackId) {
          const existing = await db.enrollment.findUnique({
            where: { userId_trackId: { userId, trackId } },
          })
          if (!existing) {
            track = await db.track.findUnique({
              where: { id: trackId },
              include: { levels: { orderBy: { order: "asc" }, take: 1, include: { modules: { where: { isPublished: true }, orderBy: { order: "asc" }, take: 1 } } } },
            })
            if (track) {
              const enrollment = await db.enrollment.create({
                data: { userId, trackId, isActive: true },
              })

              // Débloquer le 1er module
              const firstModule = track.levels[0]?.modules[0]
              if (firstModule) {
                const deadline = computeDeadline(new Date())
                await db.moduleProgress.create({
                  data: {
                    enrollmentId: enrollment.id,
                    moduleId: firstModule.id,
                    status: "UNLOCKED",
                    unlockedAt: new Date(),
                    deadline,
                  },
                })
              }

              // Créer GPA et score de sérieux initiaux
              await db.gPA.create({ data: { enrollmentId: enrollment.id, currentGpa: 0 } })
              await db.seriousnessScore.create({ data: { enrollmentId: enrollment.id } })
            }
          }
        }

        // Email de bienvenue
        const welcomeUser = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, firstName: true } })
        const firstMod = track?.levels[0]?.modules[0]
        if (welcomeUser?.email && firstMod) {
          void sendWelcomeEmail({
            to: welcomeUser.email,
            name: welcomeUser.firstName ?? welcomeUser.name ?? "Apprenant",
            trackName: track?.name ?? "",
            firstModuleTitle: firstMod.title,
            firstModuleCode: firstMod.code,
          })
        }

        console.log(`[STRIPE] Paiement confirmé — userId: ${userId}, trackId: ${trackId ?? "none"}`)
        break
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription
        // On pourrait désactiver l'accès ici — pour l'instant on log seulement
        console.log(`[STRIPE] Abonnement annulé — customerId: ${sub.customer}`)
        break
      }

      default:
        // Event non géré — OK
        break
    }

    return NextResponse.json({ received: true })
  } catch (err) {
    console.error("[STRIPE_WEBHOOK_ERROR]", err)
    return NextResponse.json({ error: "Erreur traitement webhook." }, { status: 500 })
  }
}

function computeDeadline(from: Date): Date {
  const d = new Date(from)
  d.setHours(22, 42, 0, 0)
  if (d <= from) d.setDate(d.getDate() + 1)
  return d
}

export const POST = apiRoute(_POST)
