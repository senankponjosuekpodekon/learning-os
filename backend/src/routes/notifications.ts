import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { sendPushToUser } from "./push"
import { sendNotificationEmail } from "../lib/email"

const router = Router()

const adminRoles = new Set(["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"])

const createSchema = z.object({
  userId: z.string().min(1),
  type: z.string().min(1),
  title: z.string().min(1).max(160),
  message: z.string().optional().nullable(),
  link: z.string().optional().nullable(),
})

router.get("/", authMiddleware, async (req, res) => {
  try {
    const notifications = await db.notification.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    })

    const unreadCount = await db.notification.count({
      where: { userId: req.user!.userId, readAt: null },
    })

    res.json({ notifications, unreadCount })
  } catch (err) {
    logger.error("[NOTIFICATIONS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/", authMiddleware, async (req, res) => {
  try {
    await db.notification.updateMany({
      where: { userId: req.user!.userId, readAt: null },
      data: { readAt: new Date() },
    })
    res.json({ success: true })
  } catch (err) {
    logger.error("[NOTIFICATIONS_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/", authMiddleware, async (req, res) => {
  try {
    if (!adminRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.errors.map((e) => e.message).join(", ") })
      return
    }

    const { userId, type, title, message, link } = parsed.data
    const notification = await db.notification.create({
      data: { userId, type, title, message, link },
    })

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, name: true },
    })
    if (user?.email) {
      await sendNotificationEmail({
        to: user.email,
        name: user.name,
        title,
        message,
        link,
        userId,
      })
    }

    // Envoi notification push asynchrone (non bloquant)
    sendPushToUser(userId, { title, message, link, type }).catch(() => null)

    res.status(201).json({ notification })
  } catch (err) {
    logger.error("[NOTIFICATION_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/stream", authMiddleware, (req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  })

  const send = (data: unknown) => {
    try {
      res.write(`data: ${JSON.stringify(data)}\n\n`)
    } catch {
      clearInterval(interval)
    }
  }

  send({ type: "connected", userId: req.user!.userId })

  let lastCheck = new Date()

  const interval = setInterval(async () => {
    try {
      const notifications = await db.notification.findMany({
        where: { userId: req.user!.userId, createdAt: { gt: lastCheck } },
        orderBy: { createdAt: "asc" },
      })
      if (notifications.length > 0) {
        lastCheck = notifications[notifications.length - 1].createdAt
        send({ type: "notifications", notifications })
      }
    } catch (err) {
      logger.error("[SSE_NOTIFICATIONS]", { error: err instanceof Error ? err.message : String(err) })
    }
  }, 5000)

  const close = () => {
    clearInterval(interval)
    res.end()
  }

  req.on("close", close)
  setTimeout(close, 300000)
})

export default router
