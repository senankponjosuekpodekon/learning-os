import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { logger } from "@/lib/logger"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const offer = await db.jobOffer.findUnique({ where: { id } })
    if (!offer) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 })

    const users = await db.user.findMany({
      where: { role: "LEARNER" },
      include: {
        enrollments: {
          where: { isActive: true },
          include: {
            track: { include: { domain: true } },
            gpa: true,
            seriousnessScore: true,
            moduleProgresses: { where: { status: "COMPLETED" }, include: { module: { include: { skills: true } } } },
          },
        },
        applications: { where: { jobOfferId: id } },
      },
    })

    const scored = users
      .map((user) => {
        const enrollment = user.enrollments[0]
        if (!enrollment) return null
        const gpa = enrollment.gpa?.currentGpa ?? 0
        const seriousness = enrollment.seriousnessScore?.total ?? 0
        const completedModules = enrollment.moduleProgresses.length

        if (offer.minGpa && gpa < offer.minGpa) return null
        if (offer.minSeriousness && seriousness < offer.minSeriousness) return null

        const skills = new Set<string>()
        for (const mp of enrollment.moduleProgresses) {
          for (const s of mp.module.skills) skills.add(s.name)
        }

        const score = gpa * 0.5 + seriousness * 0.5

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          gpa,
          seriousness,
          completedModules,
          track: enrollment.track.name,
          domain: enrollment.track.domain.name,
          skills: Array.from(skills).slice(0, 10),
          score,
          hasApplied: user.applications.length > 0,
        }
      })
      .filter((u): u is NonNullable<typeof u> => u !== null)
      .sort((a, b) => b.score - a.score)

    return NextResponse.json({ candidates: scored.slice(0, 50) })
  } catch (err) {
    logger.error("[ADMIN_OFFER_CANDIDATES]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
