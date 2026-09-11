import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "REVIEWER", "PEDAGOGUE"]

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const reviews = await db.review.findMany({
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
      orderBy: { scheduledAt: "asc" },
    })

    return NextResponse.json({ reviews })
  } catch (err) {
    console.error("[ADMIN_REVIEWS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { learnerId, reviewerId, moduleId, type = "HUMAN_REVIEW", scheduledAt, notes } = body

    if (!learnerId || !reviewerId || !moduleId || !scheduledAt) {
      return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 })
    }

    const review = await db.review.create({
      data: {
        learnerId,
        reviewerId,
        moduleId,
        type,
        scheduledAt: new Date(scheduledAt),
        notes,
      },
      include: {
        learner: { select: { id: true, name: true, firstName: true, email: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
        module: { select: { id: true, title: true, code: true } },
      },
    })

    return NextResponse.json({ review }, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_REVIEWS_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
