import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { createTrackSchema } from "@/lib/validation"

async function _GET() {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const tracks = await db.track.findMany({
      include: { domain: { select: { id: true, name: true } }, _count: { select: { levels: true, enrollments: true } } },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ tracks })
  } catch (err) {
    logger.error("[ADMIN_TRACKS_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const body = await req.json()
    const parsed = createTrackSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const track = await db.track.create({
      data: {
        ...parsed.data,
        averageSalary: parsed.data.averageSalary ?? null,
      },
    })

    revalidateTag("domains", "max")
    revalidateTag("tracks", "max")
    logger.info("Track created", { trackId: track.id, slug: track.slug })
    return NextResponse.json({ track }, { status: 201 })
  } catch (err) {
    logger.error("[ADMIN_TRACKS_POST]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
