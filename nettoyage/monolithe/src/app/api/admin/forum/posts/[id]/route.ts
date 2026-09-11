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
    const { isPinned, isFlagged, isDeleted } = body

    const post = await db.forumPost.update({
      where: { id },
      data: {
        isPinned: isPinned ?? undefined,
        isFlagged: isFlagged ?? undefined,
        isDeleted: isDeleted ?? undefined,
      },
    })

    return NextResponse.json({ post })
  } catch (err) {
    console.error("[ADMIN_FORUM_POST_PATCH]", err)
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
    await db.forumPost.update({ where: { id }, data: { isDeleted: true } })

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_FORUM_POST_DELETE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
