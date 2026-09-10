import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { memberId } = await params
    await db.promoMember.delete({ where: { id: memberId } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_PROMO_REMOVE_MEMBER]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}
