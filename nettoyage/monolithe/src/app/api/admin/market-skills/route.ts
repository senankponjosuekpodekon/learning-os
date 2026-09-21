import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { createMarketSkillSchema } from "@/lib/validation"
import type { Prisma } from "@prisma/client"

async function _GET() {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const marketSkills = await db.marketSkill.findMany({
      include: { domain: { select: { id: true, name: true } } },
      orderBy: { updatedAt: "desc" },
    })

    return NextResponse.json({ marketSkills })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILLS_GET]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const body = await req.json()
    const parsed = createMarketSkillSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const { domainId, name, horizon, demandScore, avgSalary, sources } = parsed.data
    const marketSkill = await db.marketSkill.create({
      data: {
        domainId,
        name,
        horizon: horizon ?? "NOW",
        demandScore,
        avgSalary,
        sources: (sources ?? {}) as Prisma.JsonObject,
      },
    })

    revalidateTag("domains", "max")
    logger.info("Market skill created", { marketSkillId: marketSkill.id })
    return NextResponse.json({ marketSkill }, { status: 201 })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILLS_POST]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const GET = apiRoute(_GET)
export const POST = apiRoute(_POST)
