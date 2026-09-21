import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "REVIEWER", "PEDAGOGUE"]

async function _PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const { status, conductedAt, duration, score, notes, answers } = body

    const review = await db.review.update({
      where: { id },
      data: {
        status,
        conductedAt: conductedAt ? new Date(conductedAt) : undefined,
        duration,
        score,
        notes,
        answers,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })

    if (status === "COMPLETED" && typeof score === "number") {
      await db.moduleProgress.updateMany({
        where: { enrollment: { userId: review.learnerId }, moduleId: review.moduleId },
        data: { reviewStatus: score >= 10 ? "PASSED" : "FAILED" },
      })
    }

    return NextResponse.json({ review })
  } catch (err) {
    console.error("[ADMIN_REVIEW_PATCH]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    await db.review.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_REVIEW_DELETE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
