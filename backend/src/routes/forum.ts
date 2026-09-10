import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const postSchema = z.object({
  promoId: z.string().min(1),
  content: z.string().min(1),
  parentId: z.string().optional().nullable(),
})

router.post("/post", authMiddleware, async (req, res) => {
  try {
    const parsed = postSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Contenu invalide." })
      return
    }

    const { promoId, content, parentId } = parsed.data
    const post = await db.forumPost.create({
      data: {
        promoId,
        userId: req.user!.userId,
        content,
        parentId: parentId || null,
      },
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        replies: {
          include: { user: { select: { id: true, name: true, firstName: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    })

    res.status(201).json(post)
  } catch (err) {
    logger.error("[forum] post failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
