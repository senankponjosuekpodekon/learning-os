import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { issueCertificate } from "@/lib/certificate"
import { hitRateLimit } from "@/lib/rate-limit"

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const limiter = await hitRateLimit({ identifier: `certificate:${session.user.id}`, limit: 3, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      return NextResponse.json(
        { error: `Trop de demandes. Réessaie dans ${limiter.retryAfter}s.` },
        { status: 429 }
      )
    }

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id, isActive: true },
      include: {
        track: { include: { domain: true } },
        gpa: true,
        seriousnessScore: true,
        moduleProgresses: { where: { status: "COMPLETED" } },
      },
    })

    if (!enrollment) return NextResponse.json({ error: "Aucun parcours actif." }, { status: 404 })

    const gpa = enrollment.gpa?.currentGpa ?? 0
    if (gpa < enrollment.track.minGpaForCert) {
      return NextResponse.json({ error: `GPA insuffisant. Minimum requis : ${enrollment.track.minGpaForCert}` }, { status: 403 })
    }

    const completedModules = enrollment.moduleProgresses.length
    const seriousness = enrollment.seriousnessScore?.total ?? 100

    const certificate = await issueCertificate({
      userId: session.user.id,
      trackId: enrollment.trackId,
      enrollmentId: enrollment.id,
      finalGpa: gpa,
      seriousnessScore: seriousness,
      completedModules,
    })

    return NextResponse.redirect(certificate.certificateUrl, { status: 303 })
  } catch (err) {
    console.error("[CERTIFICATE_ERROR]", err)
    return NextResponse.json({ error: "Erreur lors de la génération." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
