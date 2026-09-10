import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; eventId: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { eventId } = await params
    await db.promoEvent.delete({ where: { id: eventId } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_PROMO_EVENT_DELETE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const DELETE = apiRoute(_DELETE)
