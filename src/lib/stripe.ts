import Stripe from "stripe"

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-06-24.dahlia",
})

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
