import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { isAdmin } from "../lib/roles"

const router = Router()

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "REVIEWER", "PEDAGOGUE"]

router.use(authMiddleware)

router.use((req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    res.status(403).json({ error: "Non autorisé." })
    return
  }
  next()
})

router.get("/", async (req, res) => {
  try {
    const isAdmin = req.user!.role === "ADMIN" || req.user!.role === "SUPER_ADMIN"

    const [reviews, learners, modules] = await Promise.all([
      db.review.findMany({
        where: isAdmin ? {} : { reviewerId: req.user!.userId },
        include: {
          learner: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
          reviewer: { select: { id: true, name: true, firstName: true } },
          module: { select: { id: true, title: true, code: true } },
        },
        orderBy: { scheduledAt: "asc" },
      }),
      // Les reviewers doivent pouvoir choisir un learner pour planifier, mais
      // sans exposer leur email — l'admin seul reçoit l'email.
      db.user.findMany({
        where: { role: "LEARNER", isActive: true },
        select: isAdmin
          ? { id: true, name: true, firstName: true, lastName: true, email: true }
          : { id: true, name: true, firstName: true, lastName: true },
        orderBy: { name: "asc" },
        take: 200,
      }),
      db.module.findMany({
        where: { isPublished: true },
        select: { id: true, title: true, code: true },
        orderBy: { order: "asc" },
        take: 200,
      }),
    ])

    res.json({ reviews, learners, modules, reviewerId: req.user!.userId, isAdmin })
  } catch (err) {
    logger.error("[REVIEWER_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const scheduleSchema = z.object({
  learnerId: z.string().min(1),
  reviewerId: z.string().min(1),
  moduleId: z.string().min(1),
  type: z.enum(["HUMAN_REVIEW", "AI_REVIEW"]).default("HUMAN_REVIEW"),
  scheduledAt: z.string().min(1),
  notes: z.string().optional().nullable(),
})

router.post("/reviews", async (req, res) => {
  try {
    const parsed = scheduleSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Champs requis manquants." })
      return
    }
    const body = parsed.data
    const reviewerId = isAdmin(req.user!.role) ? body.reviewerId : req.user!.userId

    const review = await db.review.create({
      data: {
        learnerId: body.learnerId,
        reviewerId,
        moduleId: body.moduleId,
        type: body.type,
        scheduledAt: new Date(body.scheduledAt),
        notes: body.notes ?? undefined,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })
    res.status(201).json({ review })
  } catch (err) {
    logger.error("[REVIEWER_REVIEWS_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const evaluateSchema = z.object({
  status: z.string(),
  conductedAt: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
  score: z.number().optional().nullable(),
  notes: z.string().optional().nullable(),
  answers: z.array(z.unknown()).optional(),
})

router.patch("/reviews/:id", async (req, res) => {
  try {
    const parsed = evaluateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }
    const body = parsed.data

    const existing = await db.review.findUnique({ where: { id: req.params.id } })
    if (!existing) {
      res.status(404).json({ error: "Review introuvable." })
      return
    }
    if (!isAdmin(req.user!.role) && existing.reviewerId !== req.user!.userId) {
      res.status(403).json({ error: "Non autorisé." })
      return
    }

    const review = await db.review.update({
      where: { id: req.params.id },
      data: {
        status: body.status as "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW" | "PENDING",
        conductedAt: body.conductedAt ? new Date(body.conductedAt) : undefined,
        duration: body.duration ?? undefined,
        score: body.score ?? undefined,
        notes: body.notes ?? undefined,
        answers: body.answers as object[] | undefined,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })

    if (body.status === "COMPLETED" && typeof body.score === "number") {
      await db.moduleProgress.updateMany({
        where: { enrollment: { userId: review.learnerId }, moduleId: review.moduleId },
        data: { reviewStatus: body.score >= 10 ? "PASSED" : "FAILED" },
      })
    }

    res.json({ review })
  } catch (err) {
    logger.error("[REVIEWER_REVIEW_PATCH]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
