import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { promoId, content, parentId } = await req.json()
    if (!promoId || !content?.trim()) {
      return NextResponse.json({ error: "Champs requis manquants." }, { status: 400 })
    }

    const member = await db.promoMember.findUnique({
      where: { promoId_userId: { promoId, userId: session.user.id } },
    })
    if (!member) return NextResponse.json({ error: "Tu n'es pas membre de cette promo." }, { status: 403 })

    const post = await db.forumPost.create({
      data: {
        promoId,
        userId: session.user.id,
        content: content.trim(),
        parentId: parentId ?? null,
      },
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        replies: {
          include: { user: { select: { id: true, name: true, firstName: true } } },
        },
      },
    })

    return NextResponse.json(post, { status: 201 })
  } catch (err) {
    console.error("[FORUM_POST_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
