import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const internships = await db.internship.findMany({
      where: { userId: session.user.id },
      include: {
        company: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ internships })
  } catch (err) {
    console.error("[INTERNSHIPS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
