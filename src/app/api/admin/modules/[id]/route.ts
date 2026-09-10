import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    const body = await req.json()
    const { levelId, code, title, description, level, order, durationDays, gpaWeight, pdfUrl, isPublished, exercises, skills } = body

    // Mettre à jour le module
    const moduleData = await db.module.update({
      where: { id },
      data: {
        levelId,
        code: code?.toUpperCase(),
        title,
        description,
        level,
        order,
        durationDays,
        gpaWeight,
        pdfUrl: pdfUrl || null,
        isPublished,
      },
    })

    // Remplacer les exercices
    if (exercises !== undefined) {
      await db.exercise.deleteMany({ where: { moduleId: id } })
      if (exercises.length > 0) {
        await db.exercise.createMany({
          data: exercises.map((e: { title: string; description: string; order: number; difficulty: number; isDefi?: boolean }, i: number) => ({
            moduleId: id,
            title: e.title,
            description: e.description ?? "",
            order: e.order ?? i + 1,
            difficulty: e.difficulty ?? 1,
            isDefi: e.isDefi ?? false,
          })),
        })
      }
    }

    // Remplacer les compétences
    if (skills !== undefined) {
      await db.moduleSkill.deleteMany({ where: { moduleId: id } })
      if (skills.length > 0) {
        await db.moduleSkill.createMany({
          data: skills.map((s: { name: string }) => ({ moduleId: id, name: s.name })),
        })
      }
    }

    return NextResponse.json(moduleData)
  } catch (err) {
    console.error("[ADMIN_MODULE_UPDATE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function _DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const { id } = await params
    await db.module.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("[ADMIN_MODULE_DELETE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const PATCH = apiRoute(_PATCH)
export const DELETE = apiRoute(_DELETE)
