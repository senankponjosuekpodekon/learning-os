import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

export async function POST(req: Request) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const { moduleId, githubUrl, fileUrl } = await req.json()
    if (!moduleId) return NextResponse.json({ error: "moduleId requis." }, { status: 400 })

    const module = await db.module.findUnique({
      where: { id: moduleId },
      include: { exams: { take: 1 } },
    })
    if (!module) return NextResponse.json({ error: "Module introuvable." }, { status: 404 })

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id, isActive: true },
    })

    const progress = enrollment
      ? await db.moduleProgress.findUnique({
          where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
        })
      : null

    if (progress?.status === "LOCKED") {
      return NextResponse.json({ error: "Module verrouillé." }, { status: 403 })
    }

    // Créer la soumission
    const submission = await db.submission.create({
      data: {
        userId: session.user.id,
        moduleId,
        examId: module.exams[0]?.id ?? null,
        githubUrl: githubUrl ?? null,
        fileUrl: fileUrl ?? null,
        status: "CORRECTING",
      },
    })

    // Simulation Moulinette (Phase 1 — scoring simplifié)
    const mockResults = await simulateMoulinette(githubUrl)

    // Mettre à jour la soumission avec les résultats
    await db.submission.update({
      where: { id: submission.id },
      data: {
        status: mockResults.passed ? "PASSED" : "FAILED",
        score: mockResults.score,
        scriptResults: mockResults.details,
        correctedAt: new Date(),
      },
    })

    // Mettre à jour le progress apprenant
    if (progress && enrollment) {
      await db.moduleProgress.update({
        where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
        data: {
          status: mockResults.passed ? "COMPLETED" : "FAILED",
          score: mockResults.score,
          attempts: { increment: 1 },
          completedAt: mockResults.passed ? new Date() : null,
        },
      })

      // Recalculer GPA si module passé
      if (mockResults.passed) {
        await recalculateGPA(enrollment.id)
        await updateSeriousnessScore(enrollment.id, true)
      } else {
        await updateSeriousnessScore(enrollment.id, false)
      }
    }

    return NextResponse.json({
      success: true,
      submissionId: submission.id,
      score: mockResults.score,
      scriptResults: mockResults.details,
      message: mockResults.passed
        ? "Module validé ! Ton GPA a été mis à jour."
        : "Tentative échouée. Relis le sujet et réessaie.",
    })
  } catch (err) {
    console.error("[SUBMISSION_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

async function simulateMoulinette(githubUrl: string | null) {
  // Phase 1 : simulation — Phase 2 : vraie sandbox Docker
  await new Promise((r) => setTimeout(r, 1500)) // Simuler le temps de correction

  if (!githubUrl || !githubUrl.includes("github.com")) {
    return {
      passed: false,
      score: 0,
      details: [
        { name: "Validation URL", passed: false, feedback: "URL GitHub invalide ou manquante." },
      ],
    }
  }

  const score = Math.floor(Math.random() * 8) + 12 // Simulation : 12-20
  const passed = score >= 10

  return {
    passed,
    score,
    details: [
      { name: "Structure du projet", passed: true, feedback: "Arborescence conforme." },
      { name: "Fichiers requis", passed: true, feedback: "README.md et fichiers attendus présents." },
      { name: "Qualité du code", passed: score >= 14, feedback: score >= 14 ? "Code lisible et structuré." : "Manque de commentaires et de lisibilité." },
      { name: "Tests", passed: score >= 16, feedback: score >= 16 ? "Tests présents et fonctionnels." : "Tests absents ou incomplets." },
    ],
  }
}

async function recalculateGPA(enrollmentId: string) {
  const progresses = await db.moduleProgress.findMany({
    where: { enrollmentId, status: "COMPLETED" },
    include: { module: true },
  })

  if (progresses.length === 0) return

  let totalWeight = 0
  let weightedSum = 0
  for (const p of progresses) {
    const weight = p.module.gpaWeight
    totalWeight += weight
    weightedSum += (p.score ?? 0) * weight
  }

  const gpaValue = totalWeight > 0 ? weightedSum / totalWeight : 0

  await db.gPA.upsert({
    where: { enrollmentId },
    create: {
      enrollmentId,
      value: gpaValue,
      totalModules: progresses.length,
      passedModules: progresses.length,
    },
    update: {
      value: gpaValue,
      passedModules: progresses.length,
      totalModules: progresses.length,
    },
  })
}

async function updateSeriousnessScore(enrollmentId: string, passed: boolean) {
  const existing = await db.seriousnessScore.findUnique({ where: { enrollmentId } })
  if (!existing) {
    await db.seriousnessScore.create({
      data: { enrollmentId, deadlineScore: passed ? 100 : 85 },
    })
    return
  }
  const newDeadline = Math.max(0, existing.deadlineScore + (passed ? 2 : -10))
  const newTotal = Math.round(
    (existing.presenceScore + newDeadline + existing.consistencyScore + existing.engagementScore) / 4
  )
  await db.seriousnessScore.update({
    where: { enrollmentId },
    data: { deadlineScore: newDeadline, total: newTotal },
  })
}
