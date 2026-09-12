import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { sendPush } from "../lib/push"
import { logger } from "../lib/logger"

const router = Router()

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string(),
    auth: z.string(),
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
