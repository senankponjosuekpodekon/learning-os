import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

async function _PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { memberId } = await params
    const { role } = await req.json()
    if (!role) return NextResponse.json({ error: "Rôle requis." }, { status: 400 })

    const member = await db.promoMember.update({
      where: { id: memberId },
      data: { role },
    })

    return NextResponse.json({ member })
  } catch (err) {
    console.error("[PROMO_MEMBER_ROLE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
