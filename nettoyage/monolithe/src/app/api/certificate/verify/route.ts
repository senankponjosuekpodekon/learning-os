import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { db } from "@/lib/db"

async function _GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get("code")?.trim()

  if (!code) {
    return NextResponse.json({ error: "Paramètre 'code' manquant." }, { status: 400 })
  }

  const certificate = await db.certificate.findUnique({
    where: { verificationCode: code.toUpperCase() },
  })

  if (!certificate) {
    return NextResponse.json({ error: "Certificat introuvable." }, { status: 404 })
  }

  const [holder, track] = await Promise.all([
    db.user.findUnique({ where: { id: certificate.userId }, select: { name: true } }),
    db.track.findUnique({ where: { id: certificate.trackId }, select: { name: true, targetJob: true } }),
  ])

  return NextResponse.json({
    verificationCode: certificate.verificationCode,
    publicUrl: `https://learning-os.com/verify/${certificate.verificationCode}`,
    holder: holder?.name,
    track: track?.name,
    targetJob: track?.targetJob,
    finalGpa: certificate.finalGpa,
    seriousnessScore: certificate.seriousnessScore,
    score: Math.round((certificate.finalGpa / 20) * 100),
    issuedAt: certificate.issuedAt,
  })
}

export const GET = apiRoute(_GET)
