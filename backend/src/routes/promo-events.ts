import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { notifyPromoMembers } from "../lib/notify-promo"

const router = Router()

const allowedTypes = ["FRIDAY_WRAP", "DEMO_DAY", "HACKATHON", "MEETUP", "COMPANY_VISIT"] as const

type EventType = (typeof allowedTypes)[number]

const adminRoles = new Set(["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"])

const createSchema = z.object({
  promoId: z.string().min(1),
  title: z.string().min(1).max(160),
  type: z.enum(allowedTypes).optional(),
  description: z.string().optional().nullable(),
  scheduledAt: z.string().datetime(),
  durationMin: z.number().int().optional().nullable(),
  meetingUrl: z.string().url().refine((u) => /^https?:\/\//i.test(u), "URL http(s) requise").optional().nullable(),
  isRecurring: z.boolean().optional(),
})

const updateSchema = createSchema.partial()

// Promo de l'utilisateur (null si pas membre) — les non-modérateurs ne voient que les événements de leur promo.
async function memberPromoIds(userId: string): Promise<string[]> {
  const rows = await db.promoMember.findMany({ where: { userId }, select: { promoId: true } })
  return rows.map((r) => r.promoId)
}

router.get("/", authMiddleware, async (req, res) => {
  try {
    const { promoId, after } = req.query
    const where: Record<string, unknown> = {}
    if (adminRoles.has(req.user!.role)) {
      if (promoId) where.promoId = String(promoId)
    } else {
      const mine = await memberPromoIds(req.user!.userId)
      if (mine.length === 0) {
        res.json({ events: [] })
        return
      }
      where.promoId = promoId && mine.includes(String(promoId)) ? String(promoId) : { in: mine }
    }
    if (after) {
      const afterDate = new Date(String(after))
      if (!Number.isNaN(afterDate.getTime())) where.scheduledAt = { gte: afterDate }
    }

    const events = await db.promoEvent.findMany({
      where,
      orderBy: { scheduledAt: "asc" },
      take: 200,
    })
    res.json({ events })
  } catch (err) {
    logger.error("[PROMO_EVENTS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const event = await db.promoEvent.findUnique({ where: { id: req.params.id } })
    if (!event) {
      res.status(404).json({ error: "Événement non trouvé." })
      return
    }
    if (!adminRoles.has(req.user!.role) && !(await memberPromoIds(req.user!.userId)).includes(event.promoId)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }
    res.json({ event })
  } catch (err) {
    logger.error("[PROMO_EVENT_GET]", { error: err instanceof Error ? err.message : String(err) })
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
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const { scheduledAt, ...rest } = parsed.data
    const event = await db.promoEvent.create({
      data: {
        ...rest,
        type: (rest.type as EventType) || "MEETUP",
        scheduledAt: new Date(scheduledAt),
      },
    })

    // Notifie les membres de la promo du nouvel événement (in-app + push + email).
    notifyPromoMembers(event.promoId, {
      type: "event",
      title: event.title,
      message:
        event.description ??
        `Nouvel événement le ${event.scheduledAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`,
      link: "/dashboard/promo",
      excludeUserId: req.user!.userId,
    }).catch((err) =>
      logger.error("[PROMO_EVENT_NOTIFY]", { error: err instanceof Error ? err.message : String(err) })
    )

    res.status(201).json({ event })
  } catch (err) {
    logger.error("[PROMO_EVENT_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    if (!adminRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = updateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const { scheduledAt, ...rest } = parsed.data
    const event = await db.promoEvent.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : undefined,
      },
    })
    res.json({ event })
  } catch (err) {
    logger.error("[PROMO_EVENT_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    if (!adminRoles.has(req.user!.role)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    await db.promoEvent.delete({ where: { id: req.params.id } })
    res.status(204).send()
  } catch (err) {
    logger.error("[PROMO_EVENT_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
