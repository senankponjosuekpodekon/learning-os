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
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id: promoId } = await params
    const { userId } = await req.json()

    const promo = await db.promo.findUnique({
      where: { id: promoId },
      include: { _count: { select: { members: true } } },
    })
    if (!promo) return NextResponse.json({ error: "Promo introuvable." }, { status: 404 })
    if (promo._count.members >= promo.maxSize) {
      return NextResponse.json({ error: "Promo pleine." }, { status: 400 })
    }

    const member = await db.promoMember.create({
      data: { promoId, userId },
      include: {
        user: {
          select: {
            id: true, name: true, firstName: true, lastName: true, email: true,
            enrollments: { where: { isActive: true }, include: { gpa: true }, take: 1 },
          },
        },
      },
    })

    return NextResponse.json(member, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_PROMO_ADD_MEMBER]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
