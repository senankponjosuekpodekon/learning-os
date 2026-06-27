import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

/**
 * POST /api/admin/modules/generate
 * Phase 1 : stub structuré qui retourne un module pré-rempli sans appel GPT.
 * Phase 2 : remplacer generateModuleStub() par un appel GPT-4o avec le template PDF.
 *
 * Body : { trackId, levelId, topic, level, durationDays }
 */
export async function POST(req: Request) {
  try {
    const session = await auth()
    if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
      return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
    }

    const body = await req.json()
    const { levelId, topic, level = "BEGINNER", durationDays = 3 } = body

    if (!levelId || !topic) {
      return NextResponse.json({ error: "levelId et topic requis." }, { status: 400 })
    }

    const levelRef = await db.level.findUnique({
      where: { id: levelId },
      include: { track: { include: { domain: true } } },
    })
    if (!levelRef) return NextResponse.json({ error: "Niveau introuvable." }, { status: 404 })

    // Phase 1 — Stub structuré
    const generated = generateModuleStub({ topic, level, durationDays, domain: levelRef.track.domain.name })

    // Compter les modules du niveau pour l'ordre
    const count = await db.module.count({ where: { levelId } })

    // Créer en base directement (brouillon)
    const module = await db.module.create({
      data: {
        levelId,
        code: generated.code,
        title: generated.title,
        description: generated.description,
        level: level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
        order: count + 1,
        durationDays,
        gpaWeight: level === "ADVANCED" ? 3 : level === "INTERMEDIATE" ? 2 : 1,
        isPublished: false,
        exercises: { create: generated.exercises },
        skills: { create: generated.skills.map((s) => ({ name: s })) },
      },
      include: { exercises: true, skills: true },
    })

    return NextResponse.json({
      success: true,
      module,
      note: "Module généré en mode stub Phase 1. Connecter GPT-4o en Phase 2.",
    }, { status: 201 })
  } catch (err) {
    console.error("[AI_MODULE_GENERATE]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

function generateModuleStub({ topic, level, durationDays, domain }: {
  topic: string; level: string; durationDays: number; domain: string
}) {
  const prefix = domain.substring(0, 3).toUpperCase()
  const code = `${prefix}-AI-${Date.now().toString().slice(-3)}`

  const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2]

  return {
    code,
    title: `${topic} — ${level === "BEGINNER" ? "Introduction" : level === "INTERMEDIATE" ? "Pratique" : "Maîtrise"}`,
    description: `Module centré sur "${topic}" dans le domaine ${domain}. Ce module couvre les concepts fondamentaux, la mise en pratique et un projet de consolidation sur ${durationDays} jours.`,
    exercises: [
      {
        title: `Découverte — ${topic}`,
        description: `Explore les bases de ${topic}. Lis la documentation fournie et complète les exemples guidés.`,
        order: 1, difficulty: difficulties[0], isDefi: false,
      },
      {
        title: `Application — Mini-projet ${topic}`,
        description: `Construis un mini-projet fonctionnel en appliquant les concepts de ${topic} vus dans le brief.`,
        order: 2, difficulty: difficulties[1], isDefi: false,
      },
      {
        title: `Défi — Va plus loin avec ${topic}`,
        description: `Ajoute une fonctionnalité non demandée, optimise ton code ou rédige des tests unitaires.`,
        order: 3, difficulty: difficulties[2], isDefi: true,
      },
    ],
    skills: [
      `Comprendre et utiliser ${topic}`,
      `Produire un livrable professionnel sur ${topic}`,
      `Documenter et tester son code`,
    ],
  }
}
