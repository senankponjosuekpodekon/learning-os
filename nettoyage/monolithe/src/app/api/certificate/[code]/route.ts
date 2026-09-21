import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { generateCertificatePdf } from "@/lib/certificate"

async function _GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await params

    const certificate = await db.certificate.findUnique({
      where: { verificationCode: code },
      include: {
        user: true,
        enrollment: {
          include: {
            track: { include: { domain: true } },
            moduleProgresses: { where: { status: "COMPLETED" } },
          },
        },
      },
    })

    if (!certificate) {
      return NextResponse.json({ error: "Certificat introuvable." }, { status: 404 })
    }

    const enrollment = certificate.enrollment
    if (!enrollment) {
      return NextResponse.json({ error: "Données de parcours manquantes." }, { status: 404 })
    }

    if (certificate.certificateUrl && certificate.certificateUrl.startsWith("http")) {
      return NextResponse.redirect(certificate.certificateUrl, { status: 303 })
    }

    const publicVerifyUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? "https://learning-os.com"}/verify/${certificate.verificationCode}`

    const pdfBuffer = await generateCertificatePdf({
      name: certificate.user.name ?? `${certificate.user.firstName} ${certificate.user.lastName}`,
      trackName: enrollment.track.name,
      domainName: enrollment.track.domain.name,
      targetJob: enrollment.track.targetJob,
      gpa: certificate.finalGpa,
      seriousness: certificate.seriousnessScore,
      completedModules: enrollment.moduleProgresses.length,
      verificationCode: certificate.verificationCode,
      verificationUrl: publicVerifyUrl,
      issuedAt: certificate.issuedAt.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
    })

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="certificat-learning-os-${certificate.verificationCode}.pdf"`,
      },
    })
  } catch (err) {
    console.error("[CERTIFICATE_SERVE_ERROR]", err)
    return NextResponse.json({ error: "Erreur lors de la génération du certificat." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
