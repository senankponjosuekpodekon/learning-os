import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const createSchema = z.object({
  moduleId: z.string().min(1),
  content: z.string().optional().nullable(),
  githubUrl: z.string().optional().nullable(),
})

router.post("/create", authMiddleware, async (req, res) => {
  try {
    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }

    const { moduleId, content, githubUrl } = parsed.data
    const submission = await db.submission.create({
      data: {
        userId: req.user!.userId,
        moduleId,
        content: content || null,
        githubUrl: githubUrl || null,
        status: "PENDING",
      },
    })

    res.status(201).json({ submission })
  } catch (err) {
    logger.error("[submissions] create failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
