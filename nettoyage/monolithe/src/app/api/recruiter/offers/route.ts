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

    const offers = await db.jobOffer.findMany({
      where: { companyId },
      include: {
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ offers })
  } catch (err) {
    logger.error("[RECRUITER_OFFERS_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    const companyId = session?.user.role === "RECRUITER" ? session.user.companyId : null
    if (!companyId) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { title, description, requirements, location, contractType, durationMonths, minGpa, minSeriousness } = body

    if (!title || !description) {
      return NextResponse.json({ error: "Titre et description requis." }, { status: 400 })
    }

    const offer = await db.jobOffer.create({
      data: {
        companyId,
        title: title.trim(),
        description: description.trim(),
        requirements: requirements?.trim() ?? null,
        location: location?.trim() ?? null,
        contractType: contractType?.trim() ?? null,
        durationMonths: durationMonths ? Number(durationMonths) : null,
        minGpa: minGpa ? Number(minGpa) : null,
        minSeriousness: minSeriousness ? Number(minSeriousness) : null,
        status: "OPEN",
      },
    })

    return NextResponse.json({ offer }, { status: 201 })
  } catch (err) {
    logger.error("[RECRUITER_OFFERS_POST]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
