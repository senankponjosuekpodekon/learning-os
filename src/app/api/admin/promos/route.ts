import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { name, trackId, status, maxSize, startDate, endDate } = await req.json()
    if (!name || !trackId || !startDate) {
      return NextResponse.json({ error: "Nom, parcours et date requis." }, { status: 400 })
    }

    const promo = await db.promo.create({
      data: {
        name,
        trackId,
        status: status ?? "UPCOMING",
        maxSize: maxSize ?? 30,
        startDate: new Date(startDate),
        endDate: endDate ? new Date(endDate) : null,
      },
    })

    return NextResponse.json(promo, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_PROMO_CREATE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
