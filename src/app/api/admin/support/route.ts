import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE", "REVIEWER"]

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const tickets = await db.supportTicket.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        responder: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    })

    return NextResponse.json({ tickets })
  } catch (err) {
    console.error("[ADMIN_SUPPORT_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
