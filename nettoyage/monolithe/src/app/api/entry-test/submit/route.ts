import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { logic, problem, attention, motivation } = await req.json()
    const total = ((logic ?? 0) + (problem ?? 0) + (attention ?? 0) + (motivation ?? 0)) / 4

    const placement =
      total >= 80 ? "ADVANCED" : total >= 55 ? "INTERMEDIATE" : "BEGINNER"

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id, isActive: true },
      include: { track: true },
    })

    if (enrollment) {
      await db.entryTest.create({
        data: {
          userId: session.user.id,
          trackId: enrollment.trackId,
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

    return NextResponse.json({ success: true, placement, total })
  } catch (err) {
    console.error("[ENTRY_TEST_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
