import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { updateDomainSchema } from "@/lib/validation"

async function _PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    const body = await req.json()
    const parsed = updateDomainSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { name, slug, description, sector, trend, iconUrl, isActive } = parsed.data
    const domain = await db.domain.update({
      where: { id },
      data: {
        name,
        slug,
        description,
        sector,
        trend,
        iconUrl,
        isActive,
      },
    })

    revalidateTag("domains", "max")
    revalidateTag(`domain:${domain.id}`, "max")
    logger.info("Domain updated", { domainId: domain.id })
    return NextResponse.json({ domain })
  } catch (err) {
    logger.error("[ADMIN_DOMAIN_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    await db.domain.delete({ where: { id } })

    revalidateTag("domains", "max")
    logger.info("Domain deleted", { domainId: id })
    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_DOMAIN_DELETE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
