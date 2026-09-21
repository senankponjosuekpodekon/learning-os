import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _PATCH(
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
    const { name, description, website, logoUrl, isPartner } = body

    const company = await db.company.update({
      where: { id },
      data: {
        name: name?.trim(),
        description: description?.trim() ?? null,
        website: website?.trim() ?? null,
        logoUrl: logoUrl?.trim() ?? null,
        isPartner,
      },
    })

    return NextResponse.json({ company })
  } catch (err) {
    console.error("[ADMIN_COMPANY_PATCH]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    await db.company.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_COMPANY_DELETE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
