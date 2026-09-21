import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { updateTrackSchema } from "@/lib/validation"

async function _PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    const body = await req.json()
    const parsed = updateTrackSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { domainId, ...scalarData } = parsed.data
    const data: Prisma.TrackUpdateInput = {
      ...scalarData,
      ...(domainId && { domain: { connect: { id: domainId } } }),
    }

    const track = await db.track.update({
      where: { id },
      data,
    })

    revalidateTag("domains", "max")
    revalidateTag("tracks", "max")
    revalidateTag(`track:${track.slug}`, "max")
    logger.info("Track updated", { trackId: track.id, slug: track.slug })
    return NextResponse.json({ track })
  } catch (err) {
    logger.error("[ADMIN_TRACK_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    await db.track.delete({ where: { id } })

    revalidateTag("domains", "max")
    revalidateTag("tracks", "max")
    logger.info("Track deleted", { trackId: id })
    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_TRACK_DELETE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
