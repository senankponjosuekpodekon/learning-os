import { Router } from "express"
import { z } from "zod"
import multer from "multer"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { generateAIReviewQuestions, scoreAIAnswers, generateInterviewQuestions, scoreInterviewAnswer, type AIAnswer, type AIQuestion } from "../lib/review"
import { reviewDocument, extractTextFromBuffer, type DocumentKind } from "../lib/document-review"
import { consumeAiQuota } from "../lib/ai-quota"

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
      include: { exercises: true, skills: true, levelRef: { select: { trackId: true } } },
    })
    if (!moduleData) {
      res.status(404).json({ error: "Module introuvable." })
      return
    }

    // Seul un apprenant inscrit au parcours du module peut générer une revue.
    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user!.userId, isActive: true, trackId: moduleData.levelRef.trackId },
      select: { id: true },
    })
    if (!enrollment) {
      res.status(403).json({ error: "Tu n'es pas inscrit sur le parcours de ce module." })
      return
    }

    const existing = await db.review.findFirst({
      where: { learnerId: req.user!.userId, moduleId, type: "AI_REVIEW", status: { not: "COMPLETED" } },
    })
    if (existing) {
      res.json({ review: existing })
      return
    }

    // Chaque génération consomme du budget LLM : quota par outil, même pour les inscrits.
    const quota = await consumeAiQuota(req.user!.userId, "ai_review")
    if (!quota.allowed) {
      res.status(429).json({ error: "Limite quotidienne de revues IA atteinte.", limit: quota.limit })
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
  answers: z.array(z.object({ questionId: z.string().max(100), answer: z.string().max(4000) })).max(30),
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
    // Une revue terminée n'est pas rejouable : sinon on pourrait re-noter jusqu'à obtenir « PASSED ».
    if (review.status === "COMPLETED") {
      res.status(409).json({ error: "Cette revue est déjà terminée." })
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

// ─── Review IA de documents (CV, lettre de motivation…) ───────────────────────

const docUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

const DOCUMENT_KINDS = ["RESUME", "COVER_LETTER", "OTHER"] as const

// Accepte soit un fichier (multipart "file"), soit du texte collé (champ "text").
router.post("/document", authMiddleware, docUpload.single("file"), async (req, res) => {
  try {
    const documentType = (DOCUMENT_KINDS as readonly string[]).includes(req.body?.documentType)
      ? (req.body.documentType as DocumentKind)
      : "OTHER"
    const jobDescription = typeof req.body?.jobDescription === "string" ? req.body.jobDescription.slice(0, 8000) : undefined

    let documentText = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 50_000) : ""

    if (!documentText && req.file) {
      try {
        documentText = (await extractTextFromBuffer(req.file.buffer, req.file.mimetype, req.file.originalname)).trim()
      } catch (parseErr) {
        // Erreur de parsing = problème côté fichier utilisateur → 400, pas 500.
        res.status(400).json({
          error: parseErr instanceof Error ? parseErr.message : "Impossible de lire ce fichier.",
        })
        return
      }
    }

    if (!documentText) {
      res.status(400).json({ error: "Fournis un fichier (PDF/DOCX/TXT) ou colle le texte du document." })
      return
    }

    const quota = await consumeAiQuota(req.user!.userId, "document_review")
    if (!quota.allowed) {
      res.status(429).json({
        error: "Quota gratuit mensuel atteint pour la review de documents.",
        upgradeRequired: true,
        limit: quota.limit,
      })
      return
    }

    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })
    try {
      const result = await reviewDocument({
        documentText,
        documentType,
        jobDescription,
        lang: learner?.language,
      })
      res.json({ result, documentType, chars: documentText.length })
    } catch (llmErr) {
      // Échec du provider IA (les deux providers down) → 502 Bad Gateway.
      logger.error("[DOC_REVIEW_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service d'analyse IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[DOC_REVIEW]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de l'analyse du document." })
  }
})

// ─── Mock interview (entretien blanc + scoring STAR) ─────────────────────────

const interviewQuestionsSchema = z.object({
  role: z.string().min(1).max(200),
  company: z.string().max(200).optional(),
  context: z.string().max(2000).optional(),
  count: z.number().int().min(1).max(10).optional(),
})

// Génère une session de questions d'entretien pour un rôle cible.
router.post("/interview/questions", authMiddleware, async (req, res) => {
  try {
    const parsed = interviewQuestionsSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "role requis." })
      return
    }
    const quota = await consumeAiQuota(req.user!.userId, "interview")
    if (!quota.allowed) {
      res.status(429).json({
        error: "Quota gratuit mensuel atteint pour les entretiens blancs.",
        upgradeRequired: true,
        limit: quota.limit,
      })
      return
    }

    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })
    try {
      const result = await generateInterviewQuestions({ ...parsed.data, lang: learner?.language })
      res.json(result)
    } catch (llmErr) {
      logger.error("[INTERVIEW_QUESTIONS_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[INTERVIEW_QUESTIONS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération des questions." })
  }
})

const interviewAnswerSchema = z.object({
  role: z.string().min(1).max(200),
  question: z.string().min(1).max(1000),
  answer: z.string().min(1).max(6000),
})

// Score une réponse d'entretien selon la méthode STAR.
router.post("/interview/score", authMiddleware, async (req, res) => {
  try {
    const parsed = interviewAnswerSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "role, question et answer requis." })
      return
    }
    const scoreQuota = await consumeAiQuota(req.user!.userId, "interview_score")
    if (!scoreQuota.allowed) {
      res.status(429).json({ error: "Quota atteint pour l'évaluation des entretiens blancs.", limit: scoreQuota.limit })
      return
    }

    const learner = await db.user.findUnique({ where: { id: req.user!.userId }, select: { language: true } })
    try {
      const result = await scoreInterviewAnswer({ ...parsed.data, lang: learner?.language })
      res.json({ result })
    } catch (llmErr) {
      logger.error("[INTERVIEW_SCORE_LLM]", { error: llmErr instanceof Error ? llmErr.message : String(llmErr) })
      res.status(502).json({ error: "Le service IA est indisponible. Réessaie dans un instant." })
    }
  } catch (err) {
    logger.error("[INTERVIEW_SCORE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de l'évaluation." })
  }
})

export default router
