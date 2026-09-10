import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const companies = await db.company.findMany({
      include: { _count: { select: { jobOffers: true } } },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ companies })
  } catch (err) {
    console.error("[ADMIN_COMPANIES_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { name, description, website, logoUrl, isPartner } = body
    if (!name) return NextResponse.json({ error: "Nom requis." }, { status: 400 })

    const company = await db.company.create({
      data: {
        name: name.trim(),
        description: description?.trim() ?? null,
        website: website?.trim() ?? null,
        logoUrl: logoUrl?.trim() ?? null,
        isPartner: isPartner ?? false,
      },
    })

    return NextResponse.json({ company }, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_COMPANIES_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
