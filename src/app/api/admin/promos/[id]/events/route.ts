import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const events = await db.promoEvent.findMany({
      where: { promoId: id },
      orderBy: { scheduledAt: "asc" },
    })

    return NextResponse.json({ events })
  } catch (err) {
    console.error("[ADMIN_PROMO_EVENTS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const { title, description, type = "MEETUP", scheduledAt, durationMin = 60, meetingUrl } = body

    if (!title || !scheduledAt) {
      return NextResponse.json({ error: "Titre et date requis." }, { status: 400 })
    }

    const event = await db.promoEvent.create({
      data: {
        promoId: id,
        title: title.trim(),
        description: description?.trim() ?? null,
        type,
        scheduledAt: new Date(scheduledAt),
        durationMin,
        meetingUrl: meetingUrl?.trim() ?? null,
      },
    })

    return NextResponse.json({ event }, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_PROMO_EVENTS_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
