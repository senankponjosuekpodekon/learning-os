import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware, optionalAuthMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

router.get("/", async (req, res) => {
  try {
    const offers = await db.jobOffer.findMany({
      where: { status: "OPEN" },
      include: { company: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    })
    res.json({ offers })
  } catch (err) {
    logger.error("[OFFERS_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id", optionalAuthMiddleware, async (req, res) => {
  try {
    const offer = await db.jobOffer.findUnique({
      where: { id: req.params.id, status: "OPEN" },
      include: { company: true },
    })
    if (!offer) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }

    const hasApplied = req.user
      ? Boolean(
          await db.jobApplication.findFirst({
            where: { userId: req.user.userId, jobOfferId: offer.id },
          })
        )
      : false

    res.json({ offer, hasApplied })
  } catch (err) {
    logger.error("[OFFER_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const applySchema = z.object({
  notes: z.string().optional().nullable(),
})

router.post("/:id/apply", authMiddleware, async (req, res) => {
  try {
    const parsed = applySchema.safeParse(req.body)
    const notes = parsed.success ? parsed.data.notes : null

    const offer = await db.jobOffer.findUnique({
      where: { id: req.params.id },
      include: { company: true },
    })
    if (!offer) {
      res.status(404).json({ error: "Offre introuvable." })
      return
    }
    if (offer.status !== "OPEN") {
      res.status(400).json({ error: "Offre fermée." })
      return
    }

    const existing = await db.jobApplication.findFirst({
      where: { userId: req.user!.userId, jobOfferId: offer.id },
    })
    if (existing) {
      res.status(409).json({ error: "Déjà candidaté." })
      return
    }

    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user!.userId },
      include: { gpa: true, seriousnessScore: true },
    })

    const gpa = enrollment?.gpa?.currentGpa ?? 0
    const seriousness = enrollment?.seriousnessScore?.total ?? 0
    if (offer.minGpa && gpa < offer.minGpa) {
      res.status(403).json({ error: `GPA minimum requis : ${offer.minGpa}.` })
      return
    }
    if (offer.minSeriousness && seriousness < offer.minSeriousness) {
      res.status(403).json({ error: `Score de sérieux minimum requis : ${offer.minSeriousness}.` })
      return
    }

    const application = await db.jobApplication.create({
      data: {
        userId: req.user!.userId,
        jobOfferId: offer.id,
        status: "PENDING",
        notes: notes?.trim() ?? null,
      },
    })

    res.status(201).json({ application })
  } catch (err) {
    logger.error("[OFFER_APPLY]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
