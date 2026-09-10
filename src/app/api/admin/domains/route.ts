import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { createDomainSchema } from "@/lib/validation"

async function _GET() {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const domains = await db.domain.findMany({
      include: { _count: { select: { tracks: true, marketSkills: true } } },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ domains })
  } catch (err) {
    logger.error("[ADMIN_DOMAINS_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const body = await req.json()
    const parsed = createDomainSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { name, slug, description, sector, trend, iconUrl } = parsed.data
    const domain = await db.domain.create({
      data: {
        name,
        slug,
        description,
        sector,
        trend,
        iconUrl,
      },
    })

    revalidateTag("domains", "max")
    logger.info("Domain created", { domainId: domain.id, slug: domain.slug })
    return NextResponse.json({ domain }, { status: 201 })
  } catch (err) {
    logger.error("[ADMIN_DOMAINS_POST]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
