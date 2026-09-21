import Stripe from "stripe"

const stripeKey = process.env.STRIPE_SECRET_KEY

export const stripe = stripeKey
  ? new Stripe(stripeKey, { apiVersion: "2026-08-26.dahlia" })
  : (undefined as unknown as Stripe)

export const PLANS = {
  MONTHLY: {
    name: "Learning OS — Accès mensuel",
    priceId: process.env.STRIPE_PRICE_MONTHLY ?? "",
    amount: 4900, // 49 €
    interval: "month" as const,
  },
  ANNUAL: {
    name: "Learning OS — Accès annuel",
    priceId: process.env.STRIPE_PRICE_ANNUAL ?? "",
    amount: 39900, // 399 €
    interval: "year" as const,
  },
} as const

export type PlanKey = keyof typeof PLANS
