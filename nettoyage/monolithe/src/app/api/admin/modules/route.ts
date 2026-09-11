import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

async function _POST(req: Request) {
  try {
    const session = await safeAuth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { levelId, code, title, description, level, order, durationDays, gpaWeight, pdfUrl, isPublished, exercises, skills } = body

    if (!code || !title || !levelId) {
      return NextResponse.json({ error: "Code, titre et levelId requis." }, { status: 400 })
    }

    const moduleData = await db.module.create({
      data: {
        levelId,
        code: code.toUpperCase(),
        title,
        description: description ?? "",
        level: level ?? "BEGINNER",
        order: order ?? 1,
        durationDays: durationDays ?? 3,
        gpaWeight: gpaWeight ?? 1,
        pdfUrl: pdfUrl || null,
        isPublished: isPublished ?? false,
        exercises: {
          create: (exercises ?? []).map((e: { title: string; description: string; order: number; difficulty: number; isDefi?: boolean }, i: number) => ({
            title: e.title,
            description: e.description ?? "",
            order: e.order ?? i + 1,
            difficulty: e.difficulty ?? 1,
            isDefi: e.isDefi ?? false,
          })),
        },
        skills: {
          create: (skills ?? []).map((s: { name: string }) => ({ name: s.name })),
        },
      },
    })

    return NextResponse.json(moduleData, { status: 201 })
  } catch (err) {
    console.error("[ADMIN_MODULE_CREATE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

export const POST = apiRoute(_POST)
