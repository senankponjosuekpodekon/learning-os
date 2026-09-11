import { db } from "./db"
import { logger } from "./logger"
import { fetchWithRetry } from "./fetch-retry"
import { emitSubmissionEvent } from "./submission-events"
import { sendModuleUnlockedEmail, sendSubmissionResultEmail } from "./email"
import { issueCertificate } from "./certificate"
import {
  executeSandboxScripts,
  type SandboxEvent,
  type SandboxScript,
  type SandboxScriptResult,
} from "./moulinette"

const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434"
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b"
const DEADLINE_HOUR = 22
const DEADLINE_MINUTE = 42
const SCRIPT_WEIGHT_FALLBACK = 6

type ExamForMoulinette = { gradingCriteria?: unknown; passingScore?: number; maxScore?: number }
type ExerciseForMoulinette = { title: string; description: string }
type LevelForMoulinette = {
  order: number
  trackId: string
  track: { id: string }
  modules: Array<{ id: string; order: number }>
}
type ModuleForMoulinette = {
  id: string
  title: string
  code: string
  description: string
  order: number
  levelId: string
  exercises: ExerciseForMoulinette[]
  exams: ExamForMoulinette[]
  levelRef: LevelForMoulinette
}
type EnrollmentForMoulinette = {
  id: string
  trackId: string
  track: { minGpaForCert: number }
  seriousnessScore: { total: number } | null
}
type ProgressForMoulinette = { bestScore: number | null; lastScore: number | null; deadline: Date | null }

type CheckResult = { name: string; passed: boolean; feedback: string; points: number }
type MoulinetteResult = {
  passed: boolean
  score: number
  details: CheckResult[]
  scriptResults: SandboxScriptResult[]
  aiReview: string | null
}

export async function processSubmissionAsync(args: {
  submissionId: string
  userId: string
  moduleId: string
  moduleData: ModuleForMoulinette
  enrollment: EnrollmentForMoulinette
  progress: ProgressForMoulinette | null
  githubUrl: string | null
  fileUrl: string | null
  channel: string
}) {
  const { submissionId, userId, moduleId, moduleData, enrollment, progress, githubUrl, fileUrl, channel } = args

  try {
    const results = await runMoulinette({
      githubUrl,
      fileUrl,
      module: { title: moduleData.title, description: moduleData.description, exercises: moduleData.exercises },
      exam: moduleData.exams[0] ?? null,
      liveChannel: channel,
    })

    const now = new Date()
    const deadlineMissed = isAfterDeadline(now, progress?.deadline)

    await db.submission.update({
      where: { id: submissionId },
      data: {
        status: results.passed ? "PASSED" : "FAILED",
        score: results.score,
        scriptResults: results.scriptResults as object[],
        feedback: results.aiReview ? { aiReview: results.aiReview } : undefined,
        correctedAt: new Date(),
      },
    })

    let updatedGpa = 0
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

      updatedGpa = await recalculateGPA(enrollment.id)

      const user = await db.user.findUnique({ where: { id: userId } })

      if (results.passed) {
        await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_PASS" : "PASS")
        const nextModule = await unlockNextModule(enrollment.id, moduleData)

        if (updatedGpa >= enrollment.track.minGpaForCert) {
          const completedCount = await db.moduleProgress.count({
            where: { enrollmentId: enrollment.id, status: "COMPLETED" },
          })
          void issueCertificate({
            userId,
            trackId: enrollment.trackId,
            enrollmentId: enrollment.id,
            finalGpa: updatedGpa,
            seriousnessScore: enrollment.seriousnessScore?.total ?? 100,
            completedModules: completedCount,
          }).catch((err) => logger.error("[AUTO_CERTIFICATE_ERROR]", { error: err instanceof Error ? err.message : String(err) }))
        }

        if (user?.email) {
          void sendSubmissionResultEmail({
            to: user.email,
            name: user.name ?? "Apprenant",
            moduleTitle: moduleData.title,
            moduleCode: moduleData.code,
            score: results.score,
            passed: true,
            gpa: updatedGpa,
            userId: user.id,
          }).catch((err) => logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }))

          if (nextModule) {
            void sendModuleUnlockedEmail({
              to: user.email,
              name: user.name ?? "Apprenant",
              moduleTitle: nextModule.title,
              moduleCode: nextModule.code,
              deadlineStr: new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
              userId: user.id,
            }).catch((err) => logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }))
          }
        }
      } else {
        await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_FAIL" : "FAIL")

        if (user?.email) {
          void sendSubmissionResultEmail({
            to: user.email,
            name: user.name ?? "Apprenant",
            moduleTitle: moduleData.title,
            moduleCode: moduleData.code,
            score: results.score,
            passed: false,
            gpa: updatedGpa,
            userId: user.id,
          }).catch((err) => logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }))
        }
      }
    }

    emitSubmissionEvent(channel, {
      type: "COMPLETE",
      passed: results.passed,
      score: results.score,
      gpa: updatedGpa,
      deadlineMissed,
      message: results.passed
        ? deadlineMissed
          ? `Module validé avec ${results.score}/20 — mais soumis après 22h42 (−5 pts sérieux).`
          : `Module validé ! Score : ${results.score}/20. GPA mis à jour.`
        : `Score insuffisant (${results.score}/20). Corrige et re-soumets.`,
      details: results.details,
      scriptResults: results.scriptResults,
      aiReview: results.aiReview,
    })
  } catch (err) {
    logger.error("[submissions] correction async failed", { error: err instanceof Error ? err.message : String(err) })
    emitSubmissionEvent(channel, { type: "ERROR", message: "La correction a échoué. Réessaie dans quelques minutes." })
    throw err
  }
}

async function runMoulinette({
  githubUrl,
  fileUrl,
  module,
  exam,
  liveChannel,
}: {
  githubUrl: string | null
  fileUrl: string | null
  module: { title: string; description: string; exercises: Array<{ title: string; description: string }> }
  exam: { gradingCriteria?: unknown; passingScore?: number; maxScore?: number } | null
  liveChannel?: string
}): Promise<MoulinetteResult> {
  const checks: CheckResult[] = []
  let scriptResults: SandboxScriptResult[] = []
  const sandboxScripts = resolveSandboxScripts(exam?.gradingCriteria)
  const push = (event: Parameters<typeof emitSubmissionEvent>[1]) => {
    if (liveChannel) emitSubmissionEvent(liveChannel, event)
  }

  push({ type: "CHECK_START", name: "URL GitHub" })
  const urlCheck = checkGithubUrl(githubUrl)
  checks.push(urlCheck)
  push({ type: "CHECK_RESULT", name: urlCheck.name, passed: urlCheck.passed, feedback: urlCheck.feedback, points: urlCheck.points })
  if (!urlCheck.passed) {
    return { passed: false, score: 0, details: checks, scriptResults, aiReview: null }
  }

  push({ type: "CHECK_START", name: "Dépôt accessible" })
  const repoCheck = await checkRepoAccessible(githubUrl!)
  checks.push(repoCheck)
  push({ type: "CHECK_RESULT", name: repoCheck.name, passed: repoCheck.passed, feedback: repoCheck.feedback, points: repoCheck.points })

  push({ type: "CHECK_START", name: "README" })
  const readmeCheck = await checkFileExists(githubUrl!, "README.md")
  checks.push(readmeCheck)
  push({ type: "CHECK_RESULT", name: readmeCheck.name, passed: readmeCheck.passed, feedback: readmeCheck.feedback, points: readmeCheck.points })

  push({ type: "CHECK_START", name: "Activité du repo" })
  const contentCheck = await checkRepoHasContent(githubUrl!)
  checks.push(contentCheck)
  push({ type: "CHECK_RESULT", name: contentCheck.name, passed: contentCheck.passed, feedback: contentCheck.feedback, points: contentCheck.points })

  if (repoCheck.passed && sandboxScripts.length > 0) {
    try {
      scriptResults = await executeSandboxScripts({
        githubUrl: githubUrl ?? undefined,
        fileUrl: fileUrl ?? undefined,
        scripts: sandboxScripts,
        onEvent: (event) => forwardSandboxEvent(event, push),
      })
    } catch (err) {
      logger.error("[moulinette] sandbox failed", { error: err instanceof Error ? err.message : String(err) })
      push({ type: "ERROR", message: "Erreur lors de l'exécution des scripts Moulinette." })
      scriptResults = [
        {
          name: "Exécution scripts",
          command: "sandbox",
          passed: false,
          output: err instanceof Error ? err.message : String(err),
          exitCode: null,
          weight: 0,
          durationMs: 0,
        },
      ]
    }
  }

  const baseScore = checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0)
  const scriptScore = scriptResults.reduce((sum, s) => sum + (s.passed ? s.weight : 0), 0)
  const maxScore = exam?.maxScore ?? 20
  const rawScore = Math.min(maxScore, Math.max(0, baseScore + scriptScore))
  const passingScore = exam?.passingScore ?? 10
  const passed = rawScore >= passingScore

  let aiReview: string | null = null
  if (repoCheck.passed) {
    push({ type: "AI_REVIEW", message: "Analyse IA du dépôt" })
    aiReview = await generateAIReview({ githubUrl: githubUrl!, module }).catch(() => null)
  }

  return { passed, score: rawScore, details: checks, scriptResults, aiReview }
}

function forwardSandboxEvent(event: SandboxEvent, push: (event: Parameters<typeof emitSubmissionEvent>[1]) => void) {
  switch (event.type) {
    case "SCRIPT_START":
      push({ type: "SCRIPT_START", name: event.script })
      break
    case "SCRIPT_RESULT":
      push({
        type: "SCRIPT_RESULT",
        name: event.script,
        passed: event.success,
        feedback: summarizeOutput(event.output),
        weight: event.weight,
        durationMs: event.durationMs,
      })
      break
    default:
      break
  }
}

function summarizeOutput(output: string): string {
  if (!output) return ""
  const cleaned = output.replace(/\u001b\[[0-9;]*m/g, "").trim()
  return cleaned.length > 280 ? `${cleaned.slice(0, 277)}...` : cleaned
}

function resolveSandboxScripts(raw: unknown): SandboxScript[] {
  if (!raw) return []
  const candidateList = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { scripts?: unknown }).scripts)
      ? (raw as { scripts: unknown[] }).scripts
      : []

  return candidateList
    .map((entry, index) => normalizeSandboxScript(entry, index))
    .filter((item): item is SandboxScript => Boolean(item))
}

function normalizeSandboxScript(entry: unknown, index: number): SandboxScript | null {
  if (!entry || typeof entry !== "object") return null
  const payload = entry as Record<string, unknown>
  const command = typeof payload.command === "string" ? payload.command.trim() : ""
  if (!command) return null

  const name = typeof payload.name === "string" && payload.name.trim().length > 0 ? payload.name.trim() : `Script ${index + 1}`
  const weight = typeof payload.weight === "number" ? payload.weight : SCRIPT_WEIGHT_FALLBACK
  const timeoutMs = typeof payload.timeoutMs === "number" ? payload.timeoutMs : undefined
  const image = typeof payload.image === "string" ? payload.image : undefined
  const stopOnFail = typeof payload.stopOnFail === "boolean" ? payload.stopOnFail : undefined
  const env = sanitizeEnv(payload.env)

  return { name, command, weight, timeoutMs, image, stopOnFail, env }
}

function sanitizeEnv(env: unknown): Record<string, string> | undefined {
  if (!env || typeof env !== "object") return undefined
  const entries = Object.entries(env as Record<string, unknown>).filter(([, value]) => typeof value === "string")
  if (!entries.length) return undefined
  return Object.fromEntries(entries) as Record<string, string>
}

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
    const match = url.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
    if (!match) throw new Error("parse")
    const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}`
    const res = await fetchWithRetry(
      apiUrl,
      {
        headers: { "User-Agent": "learning-os-moulinette" },
        signal: AbortSignal.timeout(8000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    const data = (await res.json()) as { private?: boolean; full_name?: string }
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
    const res = await fetchWithRetry(
      apiUrl,
      {
        headers: { "User-Agent": "learning-os-moulinette" },
        signal: AbortSignal.timeout(8000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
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
    const res = await fetchWithRetry(
      apiUrl,
      {
        headers: { "User-Agent": "learning-os-moulinette" },
        signal: AbortSignal.timeout(8000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    const commits = (await res.json()) as Array<{ commit?: { author?: { date?: string } } }>
    const hasCommits = res.ok && Array.isArray(commits) && commits.length > 0
    return {
      name: "Contenu du dépôt",
      passed: hasCommits,
      feedback: hasCommits
        ? `Dépôt actif — dernier commit : ${
            commits[0]?.commit?.author?.date
              ? new Date(commits[0].commit.author.date).toLocaleDateString("fr-FR")
              : "récent"
          }`
        : "Dépôt vide. Pousse ton code avant de soumettre.",
      points: 6,
    }
  } catch {
    return { name: "Contenu du dépôt", passed: false, feedback: "Vérification impossible (timeout).", points: 0 }
  }
}

async function generateAIReview({
  githubUrl,
  module,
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

  const res = await fetchWithRetry(
    `${OLLAMA_URL}/api/generate`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        prompt,
        stream: false,
        options: { temperature: 0.5, num_predict: 200 },
      }),
      signal: AbortSignal.timeout(30000),
    },
    { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
  )

  if (!res.ok) throw new Error(`Ollama ${res.status}`)
  const data = (await res.json()) as { response?: string }
  return (data.response ?? "").trim()
}

function isAfterDeadline(now: Date, deadline: Date | null | undefined): boolean {
  if (deadline) return now > deadline
  return now.getHours() > DEADLINE_HOUR || (now.getHours() === DEADLINE_HOUR && now.getMinutes() >= DEADLINE_MINUTE)
}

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

type SeriousnessEvent = "PASS" | "FAIL" | "LATE_PASS" | "LATE_FAIL"

async function updateSeriousnessScore(enrollmentId: string, event: SeriousnessEvent) {
  const delta: Record<SeriousnessEvent, number> = {
    PASS: +2,
    LATE_PASS: -3,
    FAIL: -8,
    LATE_FAIL: -15,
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

  const nextInLevel = levelModules[currentIdx + 1]

  if (nextInLevel) {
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
    const levelModuleIds = levelModules.map((m) => m.id)
    const allCompleted = await db.moduleProgress.count({
      where: { enrollmentId, moduleId: { in: levelModuleIds }, status: "COMPLETED" },
    })
    if (allCompleted < levelModuleIds.length) return null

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

function computeDeadline(from: Date): Date {
  const d = new Date(from)
  d.setHours(DEADLINE_HOUR, DEADLINE_MINUTE, 0, 0)
  if (d <= from) d.setDate(d.getDate() + 1)
  return d
}
