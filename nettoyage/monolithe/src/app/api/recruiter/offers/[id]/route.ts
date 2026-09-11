import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

const allowedStatuses = ["OPEN", "CLOSED", "PAUSED"]

async function requireRecruiter() {
  const session = await safeAuth()
  const companyId = session?.user.role === "RECRUITER" ? session.user.companyId : null
  if (!companyId) return null
  return { session, companyId }
}

async function _GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const recruiter = await requireRecruiter()
    if (!recruiter) return NextResponse.json({ error: "Non autorisé." }, { status: 403 })

    const { companyId } = recruiter
    const { id } = await params
    const offer = await db.jobOffer.findFirst({
      where: { id, companyId },
      include: {
        applications: {
          orderBy: { appliedAt: "desc" },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                firstName: true,
                lastName: true,
                email: true,
                enrollments: {
                  where: { isActive: true },
                  include: { gpa: true, seriousnessScore: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    })

    if (!offer) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 })

    return NextResponse.json({ offer })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const recruiter = await requireRecruiter()
    if (!recruiter) return NextResponse.json({ error: "Non autorisé." }, { status: 403 })

    const { companyId } = recruiter
    const { id } = await params
    const body = await req.json()
    const { title, description, requirements, location, contractType, durationMonths, minGpa, minSeriousness, status } = body

    if (status && !allowedStatuses.includes(status)) {
      return NextResponse.json({ error: "Statut invalide." }, { status: 400 })
    }

    const existing = await db.jobOffer.findFirst({ where: { id, companyId } })
    if (!existing) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 })

    const offer = await db.jobOffer.update({
      where: { id },
      data: {
        title: title?.trim() ?? undefined,
        description: description?.trim() ?? undefined,
        requirements: requirements !== undefined ? (requirements?.trim() ?? null) : undefined,
        location: location !== undefined ? (location?.trim() ?? null) : undefined,
        contractType: contractType !== undefined ? (contractType?.trim() ?? null) : undefined,
        durationMonths: durationMonths !== undefined ? (durationMonths ? Number(durationMonths) : null) : undefined,
        minGpa: minGpa !== undefined ? (minGpa ? Number(minGpa) : null) : undefined,
        minSeriousness: minSeriousness !== undefined ? (minSeriousness ? Number(minSeriousness) : null) : undefined,
        status: status ?? undefined,
      },
    })

    return NextResponse.json({ offer })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const recruiter = await requireRecruiter()
    if (!recruiter) return NextResponse.json({ error: "Non autorisé." }, { status: 403 })

    const { companyId } = recruiter
    const { id } = await params
    const existing = await db.jobOffer.findFirst({ where: { id, companyId } })
    if (!existing) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 })

    await db.jobOffer.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error("[RECRUITER_OFFER_DELETE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
