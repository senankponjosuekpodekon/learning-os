import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const allowedRoles = ["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"]

export async function GET() {
  try {
    const session = await safeAuth()
    if (!session || !allowedRoles.includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const posts = await db.forumPost.findMany({
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        promo: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    })

    return NextResponse.json({ posts })
  } catch (err) {
    console.error("[ADMIN_FORUM_POSTS]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}
