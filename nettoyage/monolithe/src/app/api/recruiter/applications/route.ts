import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

async function _GET() {
  try {
    const session = await safeAuth()
    const companyId = session?.user.role === "RECRUITER" ? session.user.companyId : null
    if (!companyId) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const applications = await db.jobApplication.findMany({
      where: { jobOffer: { companyId } },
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
        jobOffer: { select: { id: true, title: true } },
      },
      orderBy: { appliedAt: "desc" },
      take: 200,
    })

    return NextResponse.json({ applications })
  } catch (err) {
    logger.error("[RECRUITER_APPLICATIONS_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
