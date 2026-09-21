import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { id } = await params
    const { notes } = await req.json()

    const offer = await db.jobOffer.findUnique({
      where: { id },
      include: { company: true },
    })
    if (!offer) return NextResponse.json({ error: "Offre introuvable." }, { status: 404 })

    if (offer.status !== "OPEN") return NextResponse.json({ error: "Offre fermée." }, { status: 400 })

    const existing = await db.jobApplication.findFirst({
      where: { userId: session.user.id, jobOfferId: id },
    })
    if (existing) return NextResponse.json({ error: "Déjà candidaté." }, { status: 409 })

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id },
      include: { gpa: true, seriousnessScore: true },
    })

    const gpa = enrollment?.gpa?.currentGpa ?? 0
    const seriousness = enrollment?.seriousnessScore?.total ?? 0
    if (offer.minGpa && gpa < offer.minGpa) {
      return NextResponse.json({ error: `GPA minimum requis : ${offer.minGpa}.` }, { status: 403 })
    }
    if (offer.minSeriousness && seriousness < offer.minSeriousness) {
      return NextResponse.json({ error: `Score de sérieux minimum requis : ${offer.minSeriousness}.` }, { status: 403 })
    }

    const application = await db.jobApplication.create({
      data: {
        userId: session.user.id,
        jobOfferId: id,
        status: "PENDING" as const,
        notes: notes?.trim() ?? null,
      },
    })

    return NextResponse.json({ application }, { status: 201 })
  } catch (err) {
    console.error("[OFFER_APPLY]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
