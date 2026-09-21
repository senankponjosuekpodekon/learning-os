import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateAIReviewQuestions } from "@/lib/review"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { moduleId } = await req.json()
    if (!moduleId) return NextResponse.json({ error: "moduleId requis." }, { status: 400 })

    const moduleData = await db.module.findUnique({
      where: { id: moduleId },
      include: { exercises: true, skills: true },
    })
    if (!moduleData) return NextResponse.json({ error: "Module introuvable." }, { status: 404 })

    const existing = await db.review.findFirst({
      where: { learnerId: session.user.id, moduleId, type: "AI_REVIEW", status: { not: "COMPLETED" } },
    })
    if (existing) {
      return NextResponse.json({ review: existing })
    }

    const ai = await generateAIReviewQuestions({
      moduleTitle: moduleData.title,
      moduleDescription: moduleData.description,
      exercises: moduleData.exercises.map((e) => ({ title: e.title, description: e.description })),
      skills: moduleData.skills.map((s) => ({ name: s.name })),
    })

    const review = await db.review.create({
      data: {
        learnerId: session.user.id,
        reviewerId: session.user.id,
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

    return NextResponse.json({ review }, { status: 201 })
  } catch (err) {
    console.error("[AI_REVIEW_CREATE]", err)
    return NextResponse.json({ error: "Erreur lors de la génération du review." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
