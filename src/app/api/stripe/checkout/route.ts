import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { stripe, PLANS, type PlanKey } from "@/lib/stripe"

/**
 * POST /api/stripe/checkout
 * Crée une session Stripe Checkout et retourne l'URL de paiement.
 * Body : { plan: "MONTHLY" | "ANNUAL", trackId? }
 */
async function _POST(req: Request) {
  try {
    if (!stripe) {
      return NextResponse.json({ error: "Paiement désactivé (Stripe non configuré)." }, { status: 503 })
    }

    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { plan = "MONTHLY", trackId } = await req.json()
    const planConfig = PLANS[plan as PlanKey]
    if (!planConfig) return NextResponse.json({ error: "Plan inconnu." }, { status: 400 })

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"

    const checkoutSession = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      customer_email: session.user.email ?? undefined,
      metadata: {
        userId: session.user.id,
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

    return NextResponse.json({ url: checkoutSession.url })
  } catch (err) {
    console.error("[STRIPE_CHECKOUT]", err)
    return NextResponse.json({ error: "Erreur création session." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
