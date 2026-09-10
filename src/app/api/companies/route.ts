import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const companies = await db.company.findMany({
      where: { isPartner: true },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ companies })
  } catch (err) {
    console.error("[COMPANIES_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
