import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateCertificatePdf } from "@/lib/certificate"
import { randomBytes } from "crypto"
import { hitRateLimit } from "@/lib/rate-limit"

export async function GET() {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const limiter = hitRateLimit({ identifier: `certificate:${session.user.id}`, limit: 3, windowMs: 10 * 60_000 })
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

    // Vérifier si un certificat existe déjà
    const existing = await db.certificate.findFirst({
      where: { userId: session.user.id, trackId: enrollment.trackId },
    })
    if (existing) {
      return NextResponse.redirect(existing.certificateUrl)
    }

    const user = await db.user.findUnique({ where: { id: session.user.id } })
    if (!user) return NextResponse.json({ error: "Utilisateur introuvable." }, { status: 404 })

    const verificationCode = `LOS-${randomBytes(4).toString("hex").toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`
    const issuedAt = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })

    const certificateUrl = `/api/certificate/${verificationCode}`
    const publicVerifyUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://learning-os.com"}/verify/${verificationCode}`

    const pdfBuffer = await generateCertificatePdf({
      name: user.name ?? `${user.firstName} ${user.lastName}`,
      trackName: enrollment.track.name,
      domainName: enrollment.track.domain.name,
      targetJob: enrollment.track.targetJob,
      gpa,
      seriousness: enrollment.seriousnessScore?.total ?? 100,
      completedModules: enrollment.moduleProgresses.length,
      verificationCode,
      verificationUrl: publicVerifyUrl,
      issuedAt,
    })

    const certificate = await db.certificate.create({
      data: {
        userId: session.user.id,
        trackId: enrollment.trackId,
        enrollmentId: enrollment.id,
        verificationCode,
        certificateUrl,
        finalGpa: gpa,
        seriousnessScore: enrollment.seriousnessScore?.total ?? 100,
      },
    })

    const response = new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="certificat-learning-os-${verificationCode}.pdf"`,
        "X-Certificate-Code": certificate.verificationCode,
      },
    })

    return response
  } catch (err) {
    console.error("[CERTIFICATE_ERROR]", err)
    return NextResponse.json({ error: "Erreur lors de la génération." }, { status: 500 })
  }
}
