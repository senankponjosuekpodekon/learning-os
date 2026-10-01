import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { pingNotificationsMany } from "../lib/notification-events"

const router = Router()

// Brief détaillé — chaque champ est pensé pour alimenter le prompt de génération.
// topic + goal sont le minimum viable ; le reste raffine fortement le résultat.
const trackRequestSchema = z.object({
  topic: z.string().trim().min(5).max(200),
  goal: z.string().trim().min(10).max(500),
  currentLevel: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  background: z.string().trim().max(1000).optional(),
  weeklyHours: z.number().int().min(1).max(80).optional(),
  deadline: z.string().trim().max(100).optional(),
  context: z.string().trim().max(2000).optional(),
  domainId: z.string().optional(),
})

router.use(authMiddleware)

// POST /api/track-requests — le learner soumet une demande de parcours.
// Rate limit : 3 demandes/jour par user.
router.post("/", async (req, res) => {
  try {
    const limiter = await hitRateLimit({
      identifier: `track-request:${req.user!.userId}`,
      limit: 3,
      windowMs: 24 * 60 * 60_000,
    })
    if (!limiter.ok) {
      res.status(429).json({ error: "Limite de 3 demandes par jour atteinte. Réessaie demain." })
      return
    }

    const parsed = trackRequestSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Le sujet (min 5 caractères) et l'objectif (min 10 caractères) sont requis." })
      return
    }
    const { domainId, ...brief } = parsed.data

    if (domainId) {
      const domain = await db.domain.findUnique({ where: { id: domainId } })
      if (!domain) {
        res.status(404).json({ error: "Domaine introuvable." })
        return
      }
    }

    const request = await db.trackRequest.create({
      data: {
        userId: req.user!.userId,
        ...brief,
        domainId: domainId ?? null,
      },
      include: { domain: { select: { name: true } } },
    })

    // Notifie les admins (in-app) — fire-and-forget.
    db.user
      .findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true }, select: { id: true } })
      .then((admins) =>
        db.notification.createMany({
          data: admins.map((a) => ({
            userId: a.id,
            type: "track_request",
            title: "Nouvelle demande de parcours",
            message: `"${brief.topic}" — ${brief.goal.slice(0, 120)}`,
            link: "/admin/track-requests",
          })),
        }).then(() => pingNotificationsMany(admins.map((a) => a.id)))
      )
      .catch((err) => logger.error("[TRACK_REQUEST_NOTIFY_ADMINS]", { error: err instanceof Error ? err.message : String(err) }))

    logger.info("[TRACK_REQUEST] created", { requestId: request.id, userId: req.user!.userId, topic: brief.topic })
    res.status(201).json({ success: true, request })
  } catch (err) {
    logger.error("[TRACK_REQUEST_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// GET /api/track-requests/mine — les demandes du learner connecté.
router.get("/mine", async (req, res) => {
  try {
    const requests = await db.trackRequest.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: "desc" },
      include: {
        domain: { select: { name: true } },
        track: { select: { name: true, slug: true, isPublished: true } },
      },
    })
    res.json({ requests })
  } catch (err) {
    logger.error("[TRACK_REQUEST_MINE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
