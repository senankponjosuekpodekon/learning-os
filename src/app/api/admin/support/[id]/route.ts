import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE", "REVIEWER"]
const allowedStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]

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
    const { response, status } = await req.json()

    if (status && !allowedStatuses.includes(status)) {
      return NextResponse.json({ error: "Statut invalide." }, { status: 400 })
    }

    const now = new Date()
    const ticket = await db.supportTicket.update({
      where: { id },
      data: {
        response: typeof response === "string" && response.trim() ? response.trim() : undefined,
        responderId: typeof response === "string" && response.trim() ? session.user.id : undefined,
        respondedAt: typeof response === "string" && response.trim() ? now : undefined,
        status: status ?? undefined,
        resolvedAt: status === "RESOLVED" || status === "CLOSED" ? now : undefined,
      },
      include: {
        user: { select: { id: true, name: true, firstName: true, lastName: true, email: true } },
        responder: { select: { id: true, name: true, firstName: true } },
      },
    })

    return NextResponse.json({ ticket })
  } catch (err) {
    console.error("[ADMIN_SUPPORT_PATCH]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
