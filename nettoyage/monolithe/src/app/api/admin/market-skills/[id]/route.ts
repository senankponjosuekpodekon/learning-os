import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"
import { revalidateTag } from "next/cache"
import { logger } from "@/lib/logger"
import { requireAdmin } from "@/lib/auth-guards"
import { updateMarketSkillSchema } from "@/lib/validation"

async function _PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    const body = await req.json()
    const parsed = updateMarketSkillSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
    }

    const marketSkill = await db.marketSkill.update({
      where: { id },
      data: parsed.data,
    })

    revalidateTag("domains", "max")
    logger.info("Market skill updated", { marketSkillId: marketSkill.id })
    return NextResponse.json({ marketSkill })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILL_PATCH]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await safeAuth()
    const guard = requireAdmin(session)
    if (guard) return guard

    const { id } = await params
    await db.marketSkill.delete({ where: { id } })

    revalidateTag("domains", "max")
    logger.info("Market skill deleted", { marketSkillId: id })
    return NextResponse.json({ success: true })
  } catch (err) {
    logger.error("[ADMIN_MARKET_SKILL_DELETE]", { error: err })
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
