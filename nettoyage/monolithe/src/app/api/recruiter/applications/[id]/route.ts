import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

const allowedStatuses = ["PENDING", "REVIEWING", "ACCEPTED", "REJECTED", "WITHDRAWN"]

async function _PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || session.user.role !== "RECRUITER" || !session.user.companyId) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const { status, recruiterNotes } = await req.json()

    if (!allowedStatuses.includes(status)) {
      return NextResponse.json({ error: "Statut invalide." }, { status: 400 })
    }

    const existing = await db.jobApplication.findFirst({
      where: {
        id,
        jobOffer: { companyId: session.user.companyId },
      },
    })
    if (!existing) return NextResponse.json({ error: "Candidature introuvable." }, { status: 404 })

    const application = await db.jobApplication.update({
      where: { id },
      data: {
        status,
        recruiterNotes: recruiterNotes !== undefined ? (recruiterNotes?.trim() ?? null) : undefined,
      },
    })

    return NextResponse.json({ application })
  } catch (err) {
    logger.error("[RECRUITER_APPLICATION_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
