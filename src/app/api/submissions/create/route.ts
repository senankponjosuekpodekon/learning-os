import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { sendSubmissionResultEmail, sendModuleUnlockedEmail } from "@/lib/email"
import { hitRateLimit } from "@/lib/rate-limit"

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434"
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b"
const DEADLINE_HOUR = 22
const DEADLINE_MINUTE = 42

// ─── Types ────────────────────────────────────────────────────────────────────

type CheckResult = { name: string; passed: boolean; feedback: string; points: number }
type MoulinetteResult = { passed: boolean; score: number; details: CheckResult[]; aiReview: string | null }

// ─── Route principale ─────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
    const session = await auth()
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

    const limiter = hitRateLimit({ identifier: `submission:${session.user.id}`, limit: 3, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      return NextResponse.json(
        { error: `Trop de soumissions. Réessaie dans ${limiter.retryAfter}s.` },
        { status: 429 }
      )
    }

    const { moduleId, githubUrl, fileUrl } = await req.json()
    if (!moduleId) return NextResponse.json({ error: "moduleId requis." }, { status: 400 })

    const moduleData = await db.module.findUnique({
      where: { id: moduleId },
      include: {
        exams: { take: 1 },
        exercises: { orderBy: { order: "asc" } },
        levelRef: {
          include: {
            track: true,
            modules: { where: { isPublished: true }, orderBy: { order: "asc" } },
          },
        },
      },
    })
    if (!moduleData) return NextResponse.json({ error: "Module introuvable." }, { status: 404 })

    const enrollment = await db.enrollment.findFirst({
      where: { userId: session.user.id, isActive: true },
      include: { track: true },
    })

    const progress = enrollment
      ? await db.moduleProgress.findUnique({
          where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
        })
      : null

    if (progress?.status === "LOCKED") {
      return NextResponse.json({ error: "Module verrouillé." }, { status: 403 })
    }

    // ── Créer la soumission ────────────────────────────────────────────────────
    const submission = await db.submission.create({
      data: {
        userId: session.user.id,
        moduleId,
        examId: moduleData.exams[0]?.id ?? null,
        githubUrl: githubUrl ?? null,
        fileUrl: fileUrl ?? null,
        status: "CORRECTING",
      },
    })

    // ── Lancer la Moulinette ──────────────────────────────────────────────────
    const results = await runMoulinette({
      githubUrl,
      module: { title: moduleData.title, description: moduleData.description, exercises: moduleData.exercises },
    })

    // ── Vérifier la deadline 22h42 ────────────────────────────────────────────
    const now = new Date()
    const deadlineMissed = isAfterDeadline(now, progress?.deadline)

    // ── Persister résultats soumission ────────────────────────────────────────
    await db.submission.update({
      where: { id: submission.id },
      data: {
        status: results.passed ? "PASSED" : "FAILED",
        score: results.score,
        scriptResults: results.details as object[],
        feedback: results.aiReview ? { aiReview: results.aiReview } : undefined,
        correctedAt: new Date(),
      },
    })

    // ── Mettre à jour la progression apprenant ────────────────────────────────
    if (progress && enrollment) {
      const newBestScore = Math.max(progress?.bestScore ?? 0, results.score)
      await db.moduleProgress.update({
        where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
        data: {
          status: results.passed ? "COMPLETED" : "FAILED",
          lastScore: results.score,
          bestScore: newBestScore,
          attempts: { increment: 1 },
          completedAt: results.passed ? new Date() : null,
        },
      })

      const updatedGpa = await recalculateGPA(enrollment.id)

      if (results.passed) {
        await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_PASS" : "PASS")
        const nextModule = await unlockNextModule(enrollment.id, moduleData)

        // Email résultat
        void sendSubmissionResultEmail({
          to: session.user.email!,
          name: session.user.name ?? "Apprenant",
          moduleTitle: moduleData.title,
          moduleCode: moduleData.code,
          score: results.score,
          passed: true,
          gpa: updatedGpa,
        })

        // Email module suivant débloqué
        if (nextModule) {
          void sendModuleUnlockedEmail({
            to: session.user.email!,
            name: session.user.name ?? "Apprenant",
            moduleTitle: nextModule.title,
            moduleCode: nextModule.code,
            deadlineStr: new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
          })
        }
      } else {
        await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_FAIL" : "FAIL")

        // Email échec
        void sendSubmissionResultEmail({
          to: session.user.email!,
          name: session.user.name ?? "Apprenant",
          moduleTitle: moduleData.title,
          moduleCode: moduleData.code,
          score: results.score,
          passed: false,
          gpa: updatedGpa,
        })
      }
    }

    return NextResponse.json({
      success: true,
      submissionId: submission.id,
      score: results.score,
      passed: results.passed,
      details: results.details,
      aiReview: results.aiReview,
      deadlineMissed,
      message: results.passed
        ? deadlineMissed
          ? `Module validé avec ${results.score}/20 — mais soumis après 22h42 (−5 pts sérieux).`
          : `Module validé ! Score : ${results.score}/20. GPA mis à jour.`
        : `Score insuffisant (${results.score}/20). Corrige et re-soumets.`,
    })
  } catch (err) {
    console.error("[SUBMISSION_ERROR]", err)
    return NextResponse.json({ error: "Erreur serveur." }, { status: 500 })
  }
}

// ─── Moulinette ───────────────────────────────────────────────────────────────

async function runMoulinette({
  githubUrl,
  module,
}: {
  githubUrl: string | null
  module: { title: string; description: string; exercises: Array<{ title: string; description: string }> }
}): Promise<MoulinetteResult> {
  const checks: CheckResult[] = []

  // ── Check 1 : URL GitHub valide ──────────────────────────────────────────
  const urlCheck = checkGithubUrl(githubUrl)
  checks.push(urlCheck)
  if (!urlCheck.passed) {
    return { passed: false, score: 0, details: checks, aiReview: null }
  }

  // ── Check 2 : Repo accessible (HEAD request) ──────────────────────────────
  const repoCheck = await checkRepoAccessible(githubUrl!)
  checks.push(repoCheck)

  // ── Check 3 : README présent via API GitHub ───────────────────────────────
  const readmeCheck = await checkFileExists(githubUrl!, "README.md")
  checks.push(readmeCheck)

  // ── Check 4 : Contenu non vide (au moins 1 commit visible) ───────────────
  const contentCheck = await checkRepoHasContent(githubUrl!)
  checks.push(contentCheck)

  // ── Calcul score basé sur checks ─────────────────────────────────────────
  const baseScore = checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0)
  const score = Math.min(20, Math.max(0, baseScore))
  const passed = score >= 10

  // ── IA Review via Ollama (async, non-bloquant sur le score) ──────────────
  let aiReview: string | null = null
  if (repoCheck.passed) {
    aiReview = await generateAIReview({ githubUrl: githubUrl!, module }).catch(() => null)
  }

  return { passed, score, details: checks, aiReview }
}

// ─── Checks individuels ───────────────────────────────────────────────────────

function checkGithubUrl(url: string | null): CheckResult {
  if (!url || !url.trim()) {
    return { name: "URL GitHub", passed: false, feedback: "Aucune URL fournie.", points: 0 }
  }
  const valid = /^https?:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+\/?/.test(url.trim())
  return {
    name: "URL GitHub",
    passed: valid,
    feedback: valid ? "URL GitHub valide." : "Format incorrect. Attendu : https://github.com/user/repo",
    points: 4,
  }
}

async function checkRepoAccessible(url: string): Promise<CheckResult> {
  try {
    // Convertir l'URL en API GitHub
    const match = url.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
    if (!match) throw new Error("parse")
    const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}`
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "learning-os-moulinette" },
      signal: AbortSignal.timeout(8000),
    })
    const data = await res.json()
    if (!res.ok || data.private) {
      return { name: "Dépôt accessible", passed: false, feedback: "Repo introuvable ou privé. Rends-le public.", points: 0 }
    }
    return { name: "Dépôt accessible", passed: true, feedback: `Repo public trouvé : ${data.full_name}`, points: 4 }
  } catch {
    return { name: "Dépôt accessible", passed: false, feedback: "Impossible de vérifier le dépôt (timeout ou rate limit).", points: 0 }
  }
}

async function checkFileExists(repoUrl: string, filename: string): Promise<CheckResult> {
  try {
    const match = repoUrl.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
    if (!match) throw new Error("parse")
    const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}/contents/${filename}`
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "learning-os-moulinette" },
      signal: AbortSignal.timeout(8000),
    })
    const found = res.ok
    return {
      name: `Fichier ${filename}`,
      passed: found,
      feedback: found ? `${filename} présent et accessible.` : `${filename} manquant — obligatoire.`,
      points: 6,
    }
  } catch {
    return { name: `Fichier ${filename}`, passed: false, feedback: "Vérification impossible (timeout).", points: 0 }
  }
}

async function checkRepoHasContent(repoUrl: string): Promise<CheckResult> {
  try {
    const match = repoUrl.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
    if (!match) throw new Error("parse")
    const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}/commits?per_page=1`
    const res = await fetch(apiUrl, {
      headers: { "User-Agent": "learning-os-moulinette" },
      signal: AbortSignal.timeout(8000),
    })
    const commits = await res.json()
    const hasCommits = res.ok && Array.isArray(commits) && commits.length > 0
    return {
      name: "Contenu du dépôt",
      passed: hasCommits,
      feedback: hasCommits
        ? `Dépôt actif — dernier commit : ${new Date(commits[0].commit?.author?.date).toLocaleDateString("fr-FR")}`
        : "Dépôt vide. Pousse ton code avant de soumettre.",
      points: 6,
    }
  } catch {
    return { name: "Contenu du dépôt", passed: false, feedback: "Vérification impossible (timeout).", points: 0 }
  }
}

// ─── IA Review Ollama ─────────────────────────────────────────────────────────

async function generateAIReview({
  githubUrl, module,
}: {
  githubUrl: string
  module: { title: string; description: string; exercises: Array<{ title: string; description: string }> }
}): Promise<string> {
  const exerciseList = module.exercises.map((e, i) => `${i + 1}. ${e.title}`).join("\n")

  const prompt = `Tu es un reviewer pédagogique bienveillant mais exigeant.
Un apprenant a soumis ce dépôt GitHub : ${githubUrl}
Pour le module : "${module.title}"
Description : ${module.description}
Exercices attendus :
${exerciseList}

Génère un feedback de review en 3-4 phrases : 
- 1 point fort (ce qui semble bien fait d'après le nom du repo et la démarche)
- 1 point d'amélioration concret
- 1 question de compréhension à poser à l'apprenant

Sois direct, concis, en français. Pas de markdown.`

  const res = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      options: { temperature: 0.5, num_predict: 200 },
    }),
    signal: AbortSignal.timeout(30000),
  })

  if (!res.ok) throw new Error(`Ollama ${res.status}`)
  const data = await res.json()
  return (data.response ?? "").trim()
}

// ─── Deadline 22h42 ───────────────────────────────────────────────────────────

function isAfterDeadline(now: Date, deadline: Date | null | undefined): boolean {
  // Si une deadline précise existe, on l'utilise
  if (deadline) return now > deadline
  // Sinon, vérifier l'heure du jour : après 22h42 = en retard
  return now.getHours() > DEADLINE_HOUR || (now.getHours() === DEADLINE_HOUR && now.getMinutes() >= DEADLINE_MINUTE)
}

// ─── GPA ─────────────────────────────────────────────────────────────────────

async function recalculateGPA(enrollmentId: string): Promise<number> {
  const progresses = await db.moduleProgress.findMany({
    where: { enrollmentId, status: { in: ["COMPLETED", "FAILED"] } },
    include: { module: true },
  })

  const completed = progresses.filter((p) => p.status === "COMPLETED")
  const passedModules = completed.length
  const failedModules = progresses.filter((p) => p.status === "FAILED").length
  const totalModules = passedModules + failedModules

  let totalWeight = 0
  let weightedSum = 0
  for (const p of completed) {
    const w = p.module.gpaWeight
    const score = p.bestScore ?? p.lastScore ?? 0
    totalWeight += w
    weightedSum += score * w
  }
  const gpaValue = totalWeight > 0 ? weightedSum / totalWeight : 0

  await db.gPA.upsert({
    where: { enrollmentId },
    create: { enrollmentId, currentGpa: gpaValue, totalModules, passedModules, failedModules },
    update: { currentGpa: gpaValue, totalModules, passedModules, failedModules },
  })
  return gpaValue
}

// ─── Score de sérieux ─────────────────────────────────────────────────────────

type SeriousnessEvent = "PASS" | "FAIL" | "LATE_PASS" | "LATE_FAIL"

async function updateSeriousnessScore(enrollmentId: string, event: SeriousnessEvent) {
  const delta: Record<SeriousnessEvent, number> = {
    PASS: +2,
    LATE_PASS: -3,   // Validé mais en retard
    FAIL: -8,         // Échec dans les temps
    LATE_FAIL: -15,  // Échec + en retard
  }
  const existing = await db.seriousnessScore.findUnique({ where: { enrollmentId } })
  if (!existing) {
    await db.seriousnessScore.create({
      data: { enrollmentId, deadlineScore: Math.max(0, 100 + delta[event]) },
    })
    return
  }
  const newDeadline = Math.min(100, Math.max(0, existing.deadlineScore + delta[event]))
  const newTotal = Math.round(
    (existing.presenceScore + newDeadline + existing.consistencyScore + existing.engagementScore) / 4
  )
  await db.seriousnessScore.update({
    where: { enrollmentId },
    data: { deadlineScore: newDeadline, total: newTotal },
  })
}

// ─── Déblocage module suivant ─────────────────────────────────────────────────

async function unlockNextModule(
  enrollmentId: string,
  currentModule: {
    id: string
    order: number
    levelId: string
    levelRef: {
      order: number
      trackId: string
      modules: Array<{ id: string; order: number }>
      track: { id: string }
    }
  }
): Promise<{ id: string; title: string; code: string } | null> {
  const levelModules = currentModule.levelRef.modules.sort((a, b) => a.order - b.order)
  const currentIdx = levelModules.findIndex((m) => m.id === currentModule.id)

  if (currentIdx === -1) return null

  const nextInLevel: typeof levelModules[0] | undefined = levelModules[currentIdx + 1]

  if (nextInLevel) {
    // Débloquer le module suivant dans le même niveau
    await db.moduleProgress.upsert({
      where: { enrollmentId_moduleId: { enrollmentId, moduleId: nextInLevel.id } },
      create: {
        enrollmentId,
        moduleId: nextInLevel.id,
        status: "UNLOCKED",
        unlockedAt: new Date(),
        deadline: computeDeadline(new Date()),
      },
      update: {
        status: "UNLOCKED",
        unlockedAt: new Date(),
        deadline: computeDeadline(new Date()),
      },
    })
    const m = await db.module.findUnique({ where: { id: nextInLevel.id }, select: { id: true, title: true, code: true } })
    return m ?? null
  } else {
    // Dernier module du niveau — vérifier si tous les modules sont validés
    const levelModuleIds = levelModules.map((m) => m.id)
    const allCompleted = await db.moduleProgress.count({
      where: { enrollmentId, moduleId: { in: levelModuleIds }, status: "COMPLETED" },
    })
    if (allCompleted < levelModuleIds.length) return null

    // Chercher le niveau suivant
    const nextLevel = await db.level.findFirst({
      where: { trackId: currentModule.levelRef.track.id, order: currentModule.levelRef.order + 1 },
      include: { modules: { where: { isPublished: true }, orderBy: { order: "asc" }, take: 1 } },
    })
    if (!nextLevel || nextLevel.modules.length === 0) return null

    const firstModuleNextLevel = nextLevel.modules[0]
    await db.moduleProgress.upsert({
      where: { enrollmentId_moduleId: { enrollmentId, moduleId: firstModuleNextLevel.id } },
      create: { enrollmentId, moduleId: firstModuleNextLevel.id, status: "UNLOCKED", unlockedAt: new Date(), deadline: computeDeadline(new Date()) },
      update: { status: "UNLOCKED", unlockedAt: new Date(), deadline: computeDeadline(new Date()) },
    })
    await db.enrollment.update({ where: { id: enrollmentId }, data: { currentLevelOrder: nextLevel.order } })
    const m = await db.module.findUnique({ where: { id: firstModuleNextLevel.id }, select: { id: true, title: true, code: true } })
    return m ?? null
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeDeadline(from: Date): Date {
  const d = new Date(from)
  // Deadline = 22h42 du même jour si avant 22h42, sinon 22h42 du lendemain
  d.setHours(DEADLINE_HOUR, DEADLINE_MINUTE, 0, 0)
  if (d <= from) d.setDate(d.getDate() + 1)
  return d
}
