import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

import { ENTRY_TEST_QUESTIONS, ENTRY_TEST_SECTIONS } from "../lib/entry-test-questions"

const answerSchema = z.object({
  sectionIdx: z.number().int().min(0),
  questionIdx: z.number().int().min(0),
  answerIdx: z.number().int().min(0),
})

const submitSchema = z.object({
  answers: z.array(answerSchema).min(1),
})

// Scoring côté serveur : le client n'envoie que les index de réponse,
// les bonnes réponses restent dans lib/entry-test-answers.ts.
function scoreAnswers(answers: z.infer<typeof answerSchema>[]): Record<string, number> {
  const result: Record<string, number> = {}
  ENTRY_TEST_SECTIONS.forEach((section, sIdx) => {
    const sectionAnswers = answers.filter((a) => a.sectionIdx === sIdx)
    let correct = 0
    for (const ans of sectionAnswers) {
      const expected = section.answers[ans.questionIdx]
      if (expected === undefined || ans.answerIdx >= 4) continue
      if (expected === -1 || ans.answerIdx === expected) correct++
    }
    result[section.id] = Math.round((correct / section.answers.length) * 100)
  })
  return result
}

// Les questions localisées, SANS les réponses — le client ne reçoit jamais
// les index des bonnes réponses (anti-triche, source unique côté serveur).
router.get("/questions", authMiddleware, (req, res) => {
  const lang = req.query.lang === "en" ? "en" : "fr"
  res.json({
    sections: ENTRY_TEST_QUESTIONS.map((s) => ({
      id: s.id,
      questions: s.questions.map((q) => ({ q: q.q[lang], opts: q.opts[lang] })),
    })),
  })
})

router.post("/submit", authMiddleware, async (req, res) => {
  try {
    const parsed = submitSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides" })
      return
    }

    const scores = scoreAnswers(parsed.data.answers)
    const { logic, problem, attention, motivation } = scores
    const total = ((logic ?? 0) + (problem ?? 0) + (attention ?? 0) + (motivation ?? 0)) / 4
    const placement = total >= 80 ? "ADVANCED" : total >= 55 ? "INTERMEDIATE" : "BEGINNER"

    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user?.userId, isActive: true },
      include: { track: true },
    })

    // Sauvegarde toujours — trackId null si pas encore d'enrollment
    // (le test précède le paiement ; lié à la track au webhook Stripe).
    if (req.user) {
      await db.entryTest.create({
        data: {
          userId: req.user.userId,
          trackId: enrollment?.trackId ?? null,
          status: "COMPLETED",
          logicScore: logic ?? null,
          problemScore: problem ?? null,
          attentionScore: attention ?? null,
          motivationScore: motivation ?? null,
          totalScore: total,
          placementLevel: placement,
          completedAt: new Date(),
        },
      })
    }

    res.json({ success: true, placement, total, scores, hasEnrollment: !!enrollment })
  } catch (err) {
    logger.error("[entry-test] submit failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
