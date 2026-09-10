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
    const offers = await db.jobOffer.findMany({
      where: { companyId: id, status: "OPEN" },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ offers })
  } catch (err) {
    console.error("[COMPANY_OFFERS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
