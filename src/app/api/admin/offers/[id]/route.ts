import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const { status, title, description, requirements, location, contractType, durationMonths, minGpa, minSeriousness } = body

    const offer = await db.jobOffer.update({
      where: { id },
      data: {
        status,
        title,
        description,
        requirements,
        location,
        contractType,
        durationMonths: durationMonths ? Number(durationMonths) : null,
        minGpa: minGpa ? Number(minGpa) : null,
        minSeriousness: minSeriousness ? Number(minSeriousness) : null,
      },
    })

    return NextResponse.json({ offer })
  } catch (err) {
    logger.error("[ADMIN_OFFER_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    await db.jobOffer.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_OFFER_DELETE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
