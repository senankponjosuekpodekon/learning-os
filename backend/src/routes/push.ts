import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { sendPush } from "../lib/push"
import { logger } from "../lib/logger"

const router = Router()

// Services de push des navigateurs (FCM, Mozilla, Apple, Windows). Le serveur POSTe vers l'endpoint enregistré :
// sans liste blanche, un utilisateur pourrait lui faire contacter n'importe quel hôte HTTPS (SSRF).
const PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "notify.windows.com",
  "push.apple.com",
  "web.push.apple.com",
]

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    if (url.protocol !== "https:" || url.port !== "" || url.username || url.password) return false
    return PUSH_HOST_SUFFIXES.some((suffix) => url.hostname === suffix || url.hostname.endsWith(`.${suffix}`))
  } catch {
    return false
  }
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000).refine(isAllowedPushEndpoint, "Endpoint de notification push non autorisé."),
  keys: z.object({
    p256dh: z.string().max(200),
    auth: z.string().max(100),
  }),
})

router.post("/subscribe", authMiddleware, async (req, res) => {
  try {
    const data = subscriptionSchema.parse(req.body)
    const subscription = await db.pushSubscription.upsert({
      where: { userId_endpoint: { userId: req.user!.userId, endpoint: data.endpoint } },
      update: { p256dh: data.keys.p256dh, auth: data.keys.auth },
      create: {
        userId: req.user!.userId,
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
      },
    })
    res.status(201).json({ ok: true, id: subscription.id })
  } catch (err) {
    logger.error("[PUSH_SUBSCRIBE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(400).json({ error: "Souscription invalide." })
  }
})

router.post("/unsubscribe", authMiddleware, async (req, res) => {
  try {
    const { endpoint } = z.object({ endpoint: z.string().url() }).parse(req.body)
    await db.pushSubscription.deleteMany({
      where: { userId: req.user!.userId, endpoint },
    })
    res.json({ ok: true })
  } catch (err) {
    logger.error("[PUSH_UNSUBSCRIBE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(400).json({ error: "Désinscription invalide." })
  }
})

export async function sendPushToUser(userId: string, payload: Record<string, unknown>) {
  const subs = await db.pushSubscription.findMany({ where: { userId } })
  for (const sub of subs) {
    const subscription = {
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh, auth: sub.auth },
    } as const
    try {
      await sendPush(subscription, payload)
    } catch {
      // Si l'endpoint est invalide, supprimer la souscription
      await db.pushSubscription.delete({ where: { id: sub.id } }).catch(() => null)
    }
  }
}

export default router
