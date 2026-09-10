import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const [company, offers] = await Promise.all([
      db.company.findUnique({ where: { id }, select: { name: true } }),
      db.jobOffer.findMany({
        where: { companyId: id },
        orderBy: { createdAt: "desc" },
      }),
    ])

    return NextResponse.json({ company, offers })
  } catch (err) {
    console.error("[ADMIN_OFFERS_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const { title, description, requirements, location, contractType, durationMonths, minGpa, minSeriousness } = body
    if (!title || !description) return NextResponse.json({ error: "Titre et description requis." }, { status: 400 })

    const offer = await db.jobOffer.create({
      data: {
        companyId: id,
        title: title.trim(),
        description: description.trim(),
        requirements: requirements?.trim() ?? null,
        location: location?.trim() ?? null,
        contractType: contractType?.trim() ?? null,
        durationMonths: durationMonths ? Number(durationMonths) : null,
        minGpa: minGpa ? Number(minGpa) : null,
        minSeriousness: minSeriousness ? Number(minSeriousness) : null,
      },
    })

    return NextResponse.json({ offer }, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_OFFERS_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
