import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { hitRateLimit } from "@/lib/rate-limit"

async function _GET() {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const tickets = await db.supportTicket.findMany({
      where: { userId: session.user.id },
      include: {
        responder: { select: { id: true, name: true, firstName: true } },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ tickets })
  } catch (err) {
    console.error("[SUPPORT_GET]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const limiter = await hitRateLimit({ identifier: `support:${session.user.id}`, limit: 5, windowMs: 60 * 60_000 })
    if (!limiter.ok) {
      return NextResponse.json(
        { error: `Trop de tickets. Réessaie dans ${limiter.retryAfter}s.` },
        { status: 429 }
      )
    }

    const { subject, content, question, alreadyTried, moduleId, moduleCode } = await req.json()
    if (!subject?.trim() || !content?.trim()) {
      return NextResponse.json({ error: "Sujet et description requis." }, { status: 400 })
    }

    const ticket = await db.supportTicket.create({
      data: {
        userId: session.user.id,
        subject: subject.trim(),
        content: content.trim(),
        question: question?.trim() || null,
        alreadyTried: alreadyTried?.trim() || null,
        moduleId: moduleId || null,
        moduleCode: moduleCode || null,
      },
    })

    return NextResponse.json({ ticket }, { status: 201 })
  } catch (err) {
    console.error("[SUPPORT_POST]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
