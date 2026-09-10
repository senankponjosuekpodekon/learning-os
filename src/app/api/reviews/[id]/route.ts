import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { id } = await params
    const review = await db.review.findFirst({
      where: { id, learnerId: session.user.id },
      include: {
        module: { select: { id: true, title: true, code: true, description: true } },
      },
    })

    if (!review) return NextResponse.json({ error: "Review introuvable." }, { status: 404 })

    return NextResponse.json({ review })
  } catch (err) {
    console.error("[REVIEW_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
