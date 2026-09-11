import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const [tickets, modules] = await Promise.all([
      db.supportTicket.findMany({
        where: { userId: req.user?.userId },
        include: { responder: { select: { id: true, name: true, firstName: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      db.module.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, code: true },
        orderBy: { order: "asc" },
        take: 200,
      }),
    ])

    res.json({ tickets, modules })
  } catch (err) {
    logger.error("[support] list failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur" })
  }
})

const createSchema = z.object({
  subject: z.string().min(1),
  content: z.string().min(1),
  question: z.string().optional().nullable(),
  alreadyTried: z.string().optional().nullable(),
  moduleId: z.string().optional().nullable(),
  moduleCode: z.string().optional().nullable(),
})

router.post("/", authMiddleware, async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `support:${req.user!.userId}`, limit: 5, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de tickets. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Champs requis manquants." })
      return
    }

    const { subject, content, question, alreadyTried, moduleId, moduleCode } = parsed.data
    const ticket = await db.supportTicket.create({
      data: {
        userId: req.user!.userId,
        subject,
        content,
        question: question || null,
        alreadyTried: alreadyTried || null,
        moduleId: moduleId || null,
        moduleCode: moduleCode || null,
      },
    })

    res.status(201).json({ ticket })
  } catch (err) {
    logger.error("[support] create failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
