import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const reviews = await db.review.findMany({
      where: { learnerId: session.user.id },
      include: {
        module: { select: { id: true, title: true, code: true } },
        reviewer: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: { scheduledAt: "asc" },
    })

    return NextResponse.json({ reviews })
  } catch (err) {
    console.error("[REVIEWS_GET_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
