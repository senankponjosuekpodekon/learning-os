import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { generateAIReviewQuestions, scoreAIAnswers, type AIAnswer, type AIQuestion } from "../lib/review"

const router = Router()

router.get("/", authMiddleware, async (req, res) => {
  try {
    const reviews = await db.review.findMany({
      where: { learnerId: req.user!.userId },
      include: {
        module: { select: { id: true, title: true, code: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: { scheduledAt: "asc" },
    })
    res.json({ reviews })
  } catch (err) {
    logger.error("[REVIEWS_GET_ERROR]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const review = await db.review.findFirst({
      where: { id: req.params.id, learnerId: req.user!.userId },
      include: {
        module: { select: { id: true, title: true, code: true, description: true } },
      },
    })
    if (!review) {
      res.status(404).json({ error: "Review introuvable." })
      return
    }
    res.json({ review })
  } catch (err) {
    logger.error("[REVIEW_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

const aiCreateSchema = z.object({
  moduleId: z.string().min(1),
})

router.post("/ai", authMiddleware, async (req, res) => {
  try {
    const parsed = aiCreateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "moduleId requis." })
      return
    }
    const { moduleId } = parsed.data

    const moduleData = await db.module.findUnique({
      where: { id: moduleId },
      include: { exercises: true, skills: true },
    })
    if (!moduleData) {
      res.status(404).json({ error: "Module introuvable." })
      return
    }

    const existing = await db.review.findFirst({
      where: { learnerId: req.user!.userId, moduleId, type: "AI_REVIEW", status: { not: "COMPLETED" } },
    })
    if (existing) {
      res.json({ review: existing })
      return
    }

    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })

    const ai = await generateAIReviewQuestions({
      moduleTitle: moduleData.title,
      moduleDescription: moduleData.description,
      exercises: moduleData.exercises.map((e) => ({ title: e.title, description: e.description })),
      skills: moduleData.skills.map((s) => ({ name: s.name })),
      lang: learner?.language,
    })

    const review = await db.review.create({
      data: {
        learnerId: req.user!.userId,
        reviewerId: req.user!.userId,
        moduleId,
        type: "AI_REVIEW",
        status: "SCHEDULED",
        scheduledAt: new Date(),
        questions: ai.questions as object[],
        aiQuestions: ai.questions as object[],
      },
      include: {
        module: { select: { id: true, title: true, code: true } },
      },
    })

    res.status(201).json({ review })
  } catch (err) {
    logger.error("[AI_REVIEW_CREATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération du review." })
  }
})

const answerSchema = z.object({
  answers: z.array(z.object({ questionId: z.string(), answer: z.string() })),
})

router.post("/ai/:id/answer", authMiddleware, async (req, res) => {
  try {
    const parsed = answerSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Réponses requises." })
      return
    }
    const answers = parsed.data.answers as AIAnswer[]

    const review = await db.review.findFirst({
      where: { id: req.params.id, learnerId: req.user!.userId, type: "AI_REVIEW" },
      include: { module: { include: { exercises: true, skills: true } } },
    })
    if (!review) {
      res.status(404).json({ error: "Review introuvable." })
      return
    }

    const questions = (review.questions as AIQuestion[]) ?? []
    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })
    const result = await scoreAIAnswers({
      moduleTitle: review.module.title,
      moduleDescription: review.module.description,
      questions,
      answers,
      lang: learner?.language,
    })

    const reviewStatus = result.score >= 10 ? "PASSED" : "FAILED"

    const [updatedReview] = await db.$transaction([
      db.review.update({
        where: { id: review.id },
        data: {
          answers: answers as object[],
          score: result.score,
          notes: `${result.notes}\n\n${result.feedback}`.trim(),
          conductedAt: new Date(),
          status: "COMPLETED",
        },
      }),
      db.moduleProgress.updateMany({
        where: { enrollment: { userId: req.user!.userId }, moduleId: review.moduleId },
        data: { reviewStatus },
      }),
    ])

    res.json({ review: updatedReview, result })
  } catch (err) {
    logger.error("[AI_REVIEW_ANSWER]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la correction." })
  }
})

export default router
