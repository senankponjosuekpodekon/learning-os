import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { scoreAIAnswers, type AIQuestion, type AIAnswer } from "@/lib/review"

async function _POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { id } = await params
    const { answers } = await req.json() as { answers: AIAnswer[] }
    if (!answers || !Array.isArray(answers)) {
      return NextResponse.json({ error: "Réponses requises." }, { status: 400 })
    }

    const review = await db.review.findFirst({
      where: { id, learnerId: session.user.id, type: "AI_REVIEW" },
      include: { module: { include: { exercises: true, skills: true } } },
    })
    if (!review) return NextResponse.json({ error: "Review introuvable." }, { status: 404 })

    const questions = (review.questions as AIQuestion[]) ?? []
    const result = await scoreAIAnswers({
      moduleTitle: review.module.title,
      moduleDescription: review.module.description,
      questions,
      answers,
    })

    const reviewStatus = result.score >= 10 ? "PASSED" : "FAILED"

    const [updatedReview] = await db.$transaction([
      db.review.update({
        where: { id },
        data: {
          answers: answers as object[],
          score: result.score,
          notes: `${result.notes}\n\n${result.feedback}`.trim(),
          conductedAt: new Date(),
          status: "COMPLETED",
        },
      }),
      db.moduleProgress.updateMany({
        where: { enrollment: { userId: session.user.id }, moduleId: review.moduleId },
        data: { reviewStatus },
      }),
    ])

    return NextResponse.json({ review: updatedReview, result })
  } catch (err) {
    console.error("[AI_REVIEW_ANSWER]", err)
    return NextResponse.json({ error: "Erreur lors de la correction." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
