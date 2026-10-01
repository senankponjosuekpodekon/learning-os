import { db } from "./db"
import { logger } from "./logger"
import { fetchWithRetry } from "./fetch-retry"
import { emitSubmissionEvent } from "./submission-events"
import { sendModuleUnlockedEmail, sendSubmissionResultEmail } from "./email"
import { issueCertificate } from "./certificate"
import {
  executeSandboxScripts,
  verifyArchiveUrl,
  type SandboxEvent,
  type SandboxScript,
  type SandboxScriptResult,
} from "./moulinette"
import { githubApiHeaders } from "./github"
import { llmGenerateJson, jsonSchemaSpec } from "./llm"
import { extractTextFromBuffer } from "./document-review"

const DEADLINE_HOUR = 22
const DEADLINE_MINUTE = 42
const SCRIPT_WEIGHT_FALLBACK = 6
// Les checks structurels (repo existe, README, commits) prouvent la forme, pas le fond —
// ils ne peuvent pas à eux seuls faire valider un module. Le reste vient des scripts
// sandbox et de la review IA qui lit réellement le contenu du dépôt.
const STRUCTURAL_CAP = 8
const AI_REVIEW_MAX_POINTS = 12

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
  content: string | null
  artifactId: string | null
  channel: string
}) {
  const { submissionId, userId, moduleId, moduleData, enrollment, progress, githubUrl, fileUrl, content, artifactId, channel } = args

  try {
    const results = await runMoulinette({
      githubUrl,
      fileUrl,
      content,
      artifactId,
      module: { title: moduleData.title, description: moduleData.description, exercises: moduleData.exercises },
      exam: moduleData.exams[0] ?? null,
      liveChannel: channel,
      userId,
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
              deadlineStr: computeDeadline(new Date()).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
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
    // Sans ça la soumission resterait "CORRECTING" pour toujours (UI bloquée).
    await db.submission.update({
      where: { id: submissionId },
      data: { status: "FAILED", feedback: { error: "Correction interrompue — réessaie." }, correctedAt: new Date() },
    }).catch((dbErr) => logger.error("[submissions] failed to mark submission FAILED", { error: dbErr instanceof Error ? dbErr.message : String(dbErr) }))
    emitSubmissionEvent(channel, { type: "ERROR", message: "La correction a échoué. Réessaie dans quelques minutes." })
    throw err
  }
}

// Longueur minimale d'un livrable texte — en dessous, impossible d'évaluer quoi que ce soit.
const MIN_TEXT_LENGTH = 100

async function runMoulinette({
  githubUrl,
  fileUrl,
  content,
  artifactId,
  module,
  exam,
  liveChannel,
  userId,
}: {
  githubUrl: string | null
  fileUrl: string | null
  content: string | null
  artifactId: string | null
  module: { title: string; description: string; exercises: Array<{ title: string; description: string }> }
  exam: { gradingCriteria?: unknown; passingScore?: number; maxScore?: number } | null
  liveChannel?: string
  userId: string
}): Promise<MoulinetteResult> {
  const checks: CheckResult[] = []
  let scriptResults: SandboxScriptResult[] = []
  const sandboxScripts = resolveSandboxScripts(exam?.gradingCriteria)
  const push = (event: Parameters<typeof emitSubmissionEvent>[1]) => {
    if (liveChannel) emitSubmissionEvent(liveChannel, event)
  }

  let sourceOk = false
  // Texte du livrable à faire relire par l'IA — repo snapshot (GitHub), texte extrait
  // (document uploadé), contenu d'artifact portfolio, ou texte collé directement.
  let deliverableText: string | null = null
  let deliverableKind: "repo" | "document" | "artifact" | "text" | null = null

  if (githubUrl) {
    push({ type: "CHECK_START", name: "URL GitHub" })
    const urlCheck = checkGithubUrl(githubUrl)
    checks.push(urlCheck)
    push({ type: "CHECK_RESULT", name: urlCheck.name, passed: urlCheck.passed, feedback: urlCheck.feedback, points: urlCheck.points })
    if (!urlCheck.passed) {
      return { passed: false, score: 0, details: checks, scriptResults, aiReview: null }
    }

    push({ type: "CHECK_START", name: "Dépôt accessible" })
    const repoCheck = await checkRepoAccessible(githubUrl)
    checks.push(repoCheck)
    push({ type: "CHECK_RESULT", name: repoCheck.name, passed: repoCheck.passed, feedback: repoCheck.feedback, points: repoCheck.points })

    push({ type: "CHECK_START", name: "README" })
    const readmeCheck = await checkFileExists(githubUrl, "README.md")
    checks.push(readmeCheck)
    push({ type: "CHECK_RESULT", name: readmeCheck.name, passed: readmeCheck.passed, feedback: readmeCheck.feedback, points: readmeCheck.points })

    push({ type: "CHECK_START", name: "Activité du repo" })
    const contentCheck = await checkRepoHasContent(githubUrl)
    checks.push(contentCheck)
    push({ type: "CHECK_RESULT", name: contentCheck.name, passed: contentCheck.passed, feedback: contentCheck.feedback, points: contentCheck.points })

    sourceOk = repoCheck.passed
    deliverableKind = "repo"
  } else if (fileUrl) {
    push({ type: "CHECK_START", name: "Fichier livrable" })
    const docCheck = await checkDocument(fileUrl)
    checks.push(docCheck.check)
    push({ type: "CHECK_RESULT", name: docCheck.check.name, passed: docCheck.check.passed, feedback: docCheck.check.feedback, points: docCheck.check.points })
    sourceOk = docCheck.check.passed
    deliverableText = docCheck.text
    deliverableKind = docCheck.text ? "document" : null
    if (!docCheck.check.passed) {
      return { passed: false, score: 0, details: checks, scriptResults, aiReview: null }
    }
  } else if (artifactId) {
    push({ type: "CHECK_START", name: "Artifact portfolio" })
    const artifact = await db.artifact.findFirst({ where: { id: artifactId, userId } })
    const artifactCheck: CheckResult = artifact && artifact.content.trim().length >= MIN_TEXT_LENGTH
      ? { name: "Artifact portfolio", passed: true, feedback: `« ${artifact.title} » (${artifact.type})`, points: STRUCTURAL_CAP }
      : { name: "Artifact portfolio", passed: false, feedback: artifact ? "Contenu trop court pour être évalué." : "Artifact introuvable.", points: 0 }
    checks.push(artifactCheck)
    push({ type: "CHECK_RESULT", name: artifactCheck.name, passed: artifactCheck.passed, feedback: artifactCheck.feedback, points: artifactCheck.points })
    sourceOk = artifactCheck.passed
    deliverableText = artifact?.content ?? null
    deliverableKind = "artifact"
    if (!artifactCheck.passed) {
      return { passed: false, score: 0, details: checks, scriptResults, aiReview: null }
    }
  } else if (content && content.trim().length >= MIN_TEXT_LENGTH) {
    const textCheck: CheckResult = { name: "Livrable texte", passed: true, feedback: `${content.trim().length} caractères.`, points: STRUCTURAL_CAP }
    checks.push(textCheck)
    push({ type: "CHECK_RESULT", name: textCheck.name, passed: true, feedback: textCheck.feedback, points: textCheck.points })
    sourceOk = true
    deliverableText = content
    deliverableKind = "text"
  } else {
    const feedback = content
      ? `Texte trop court (${content.trim().length} caractères — minimum ${MIN_TEXT_LENGTH}).`
      : "Aucun livrable (GitHub, fichier, texte ou artifact) fourni."
    checks.push({ name: "Livrable", passed: false, feedback, points: 0 })
    return { passed: false, score: 0, details: checks, scriptResults, aiReview: null }
  }

  if (sourceOk && sandboxScripts.length > 0) {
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

  let aiReview: string | null = null
  let aiScore = 0
  if (sourceOk && (deliverableKind === "repo" ? githubUrl : deliverableText)) {
    push({ type: "AI_REVIEW", message: "Analyse IA du livrable" })
    const review = await generateAIReview({
      githubUrl: deliverableKind === "repo" ? githubUrl! : undefined,
      text: deliverableKind !== "repo" ? deliverableText! : undefined,
      module,
      userId,
    }).catch(() => null)
    if (review) {
      aiReview = review.text
      aiScore = review.score
      // Visible dans le flux live comme un check — transparence sur la notation.
      push({ type: "CHECK_RESULT", name: "Review IA (contenu)", passed: review.score > 0, feedback: review.text, points: review.score })
    }
  }

  // Score = structure (≤ STRUCTURAL_CAP) + scripts sandbox + évaluation IA du contenu.
  // Un repo vide de sens ne peut plus valider un module.
  const baseScore = Math.min(STRUCTURAL_CAP, checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0))
  const scriptScore = scriptResults.reduce((sum, s) => sum + (s.passed ? s.weight : 0), 0)
  const maxScore = exam?.maxScore ?? 20
  const rawScore = Math.min(maxScore, Math.max(0, baseScore + scriptScore + aiScore))
  const passingScore = exam?.passingScore ?? 10
  const passed = rawScore >= passingScore

  return { passed, score: rawScore, details: checks, scriptResults, aiReview }
}

// Vérifie un fichier soumis : zip (projet) ou document (PDF/DOCX/TXT).
// Pour un document, on extrait aussi le texte pour la review IA.
async function checkDocument(fileUrl: string): Promise<{ check: CheckResult; text: string | null }> {
  const result = await verifyArchiveUrl(fileUrl)
  if (!result.ok || !result.buffer) {
    return { check: { name: "Fichier livrable", passed: false, feedback: result.detail, points: 0 }, text: null }
  }

  const filename = decodeURIComponent(fileUrl.split("/").pop() ?? "").toLowerCase()
  const isZip = filename.endsWith(".zip") || (result.buffer.length > 4 && result.buffer.readUInt32LE(0) === 0x04034b50)

  if (isZip) {
    return {
      check: { name: "Archive livrable", passed: true, feedback: result.detail, points: STRUCTURAL_CAP },
      text: null, // pour un zip, la review IA s'appuie sur les scripts sandbox si définis
    }
  }

  // Document (PDF, DOCX, texte) — extraction du texte pour évaluation du contenu.
  try {
    const text = await extractTextFromBuffer(result.buffer, "", filename)
    const trimmed = text.trim()
    if (trimmed.length < MIN_TEXT_LENGTH) {
      return {
        check: { name: "Fichier livrable", passed: false, feedback: `Document quasi vide (${trimmed.length} caractères extraits).`, points: 0 },
        text: null,
      }
    }
    return {
      check: { name: "Fichier livrable", passed: true, feedback: `Document reçu — ${trimmed.length} caractères extraits.`, points: STRUCTURAL_CAP },
      text: trimmed.slice(0, 20_000),
    }
  } catch (err) {
    return {
      check: {
        name: "Fichier livrable",
        passed: false,
        feedback: `Lecture du document impossible : ${err instanceof Error ? err.message : "format non supporté"}`,
      points: 0 },
      text: null,
    }
  }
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
    points: 2,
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
        headers: githubApiHeaders(),
        signal: AbortSignal.timeout(8000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    const data = (await res.json()) as { private?: boolean; full_name?: string }
    if (!res.ok || data.private) {
      return { name: "Dépôt accessible", passed: false, feedback: "Repo introuvable ou privé. Rends-le public.", points: 0 }
    }
    return { name: "Dépôt accessible", passed: true, feedback: `Repo public trouvé : ${data.full_name}`, points: 2 }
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
        headers: githubApiHeaders(),
        signal: AbortSignal.timeout(8000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    const found = res.ok
    return {
      name: `Fichier ${filename}`,
      passed: found,
      feedback: found ? `${filename} présent et accessible.` : `${filename} manquant — obligatoire.`,
      points: 2,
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
        headers: githubApiHeaders(),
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
      points: 2,
    }
  } catch {
    return { name: "Contenu du dépôt", passed: false, feedback: "Vérification impossible (timeout).", points: 0 }
  }
}

const AI_REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "feedback"],
  properties: {
    score: { type: "number" },        // 0..AI_REVIEW_MAX_POINTS
    feedback: { type: "string" },
  },
}

// Récupère un snapshot réel du repo : arborescence + README + quelques fichiers
// source représentatifs. Retourne null si l'API GitHub est inaccessible.
async function fetchRepoSnapshot(owner: string, repo: string): Promise<string | null> {
  try {
    const treeRes = await fetchWithRetry(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
      { headers: githubApiHeaders(), signal: AbortSignal.timeout(10_000) },
      { retries: 1, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    if (!treeRes.ok) return null
    const tree = (await treeRes.json()) as { tree?: { path?: string; type?: string; size?: number }[] }
    const files = (tree.tree ?? []).filter((f) => f.type === "blob" && f.path)
    const paths = files.map((f) => f.path!) as string[]

    // README si présent + jusqu'à 3 fichiers source de taille raisonnable.
    const SOURCE_EXT = /\.(ts|tsx|js|jsx|py|java|go|rs|rb|php|cs|sql|html|css)$/i
    const readmePath = paths.find((p) => /readme\.md$/i.test(p))
    const codePaths = files
      .filter((f) => f.path && SOURCE_EXT.test(f.path) && (f.size ?? 0) > 0 && (f.size ?? 0) < 30_000 && f.path.split("/").length <= 3)
      .slice(0, 3)
      .map((f) => f.path!)

    const parts: string[] = [`Arborescence (${paths.length} fichiers) :\n${paths.slice(0, 80).join("\n")}`]

    for (const path of [readmePath, ...codePaths].filter((p): p is string => Boolean(p))) {
      try {
        const fileRes = await fetchWithRetry(
          `https://api.github.com/repos/${owner}/${repo}/contents/${path}`,
          { headers: githubApiHeaders(), signal: AbortSignal.timeout(8_000) },
          { retries: 1, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
        )
        if (!fileRes.ok) continue
        const fileData = (await fileRes.json()) as { content?: string; encoding?: string }
        if (fileData.content && fileData.encoding === "base64") {
          const text = Buffer.from(fileData.content, "base64").toString("utf8").slice(0, 4000)
          parts.push(`\n--- ${path} ---\n${text}`)
        }
      } catch {
        continue
      }
    }
    return parts.join("\n")
  } catch {
    return null
  }
}

// Review IA qui lit réellement le livrable soumis et le note de 0 à AI_REVIEW_MAX_POINTS.
// Le score alimente la note finale — le fond compte, pas seulement la forme.
async function generateAIReview({
  githubUrl,
  text,
  module,
  userId,
}: {
  githubUrl?: string
  text?: string
  module: { title: string; description: string; exercises: Array<{ title: string; description: string }> }
  userId: string
}): Promise<{ text: string; score: number } | null> {
  const exerciseList = module.exercises.map((e, i) => `${i + 1}. ${e.title} — ${e.description}`).join("\n")

  let snapshot: string | null = null
  let sourceDesc: string
  if (githubUrl) {
    const match = githubUrl.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
    snapshot = match ? await fetchRepoSnapshot(match[1], match[2].replace(/\.git$/, "")) : null
    sourceDesc = snapshot
      ? `Contenu réel du dépôt :\n${snapshot}`
      : `Le dépôt n'a pas pu être lu (API inaccessible). Repo : ${githubUrl} — note 0 et explique que le contenu n'a pas pu être vérifié.`
  } else if (text) {
    sourceDesc = `Contenu du livrable :\n"""\n${text.slice(0, 15_000)}\n"""`
  } else {
    return null
  }

  const prompt = `Tu es un reviewer pédagogique exigeant qui évalue un livrable de formation.
Module : "${module.title}"
Description : ${module.description}
Exercices attendus :
${exerciseList}

${sourceDesc}

Évalue si le livrable répond aux exercices demandés. Attribue une note de 0 à ${AI_REVIEW_MAX_POINTS} :
- ${AI_REVIEW_MAX_POINTS} : tous les exercices sont traités avec un contenu pertinent et de qualité
- ~${Math.round(AI_REVIEW_MAX_POINTS / 2)} : partiellement traité ou qualité inégale
- 0-3 : hors sujet, livrable vide de sens, ou contenu non vérifiable

Fournis aussi un feedback de 3-4 phrases : 1 point fort, 1 amélioration concrète, 1 question de compréhension. Direct, sans markdown.

Réponds UNIQUEMENT en JSON : { "score": <number>, "feedback": "<text>" }`

  const learner = await db.user.findUnique({ where: { id: userId }, select: { language: true } })
  const { data } = await llmGenerateJson<{ score?: number; feedback?: string }>({
    prompt,
    temperature: 0.4,
    maxTokens: 500,
    timeoutMs: 60_000,
    jsonSchema: jsonSchemaSpec("submission_review", AI_REVIEW_SCHEMA),
    lang: learner?.language,
  })
  if (typeof data.feedback !== "string" || !data.feedback.trim()) return null
  const score = Math.min(AI_REVIEW_MAX_POINTS, Math.max(0, Math.round(Number(data.score) || 0)))
  return { text: data.feedback, score }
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
  // Transaction : le read-modify-write doit être atomique si deux corrections
  // aboutissent en parallèle (ex. re-soumission immédiate).
  await db.$transaction(async (tx) => {
    const existing = await tx.seriousnessScore.findUnique({ where: { enrollmentId } })
    if (!existing) {
      await tx.seriousnessScore.create({
        data: { enrollmentId, deadlineScore: Math.max(0, 100 + delta[event]) },
      })
      return
    }
    const newDeadline = Math.min(100, Math.max(0, existing.deadlineScore + delta[event]))
    const newTotal = Math.round(
      (existing.presenceScore + newDeadline + existing.consistencyScore + existing.engagementScore) / 4
    )
    await tx.seriousnessScore.update({
      where: { enrollmentId },
      data: { deadlineScore: newDeadline, total: newTotal },
    })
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

// ── Reaper ────────────────────────────────────────────────────────────────────
// Le traitement est in-process : un restart/deploy (SIGTERM) laisse des
// soumissions en CORRECTING éternel. Ce sweep les marque FAILED pour que le
// learner puisse resoumettre — appelé au boot et périodiquement.
const STALE_CORRECTING_MS = 15 * 60_000

export async function reapStaleSubmissions(): Promise<number> {
  const cutoff = new Date(Date.now() - STALE_CORRECTING_MS)
  const result = await db.submission.updateMany({
    where: { status: "CORRECTING", submittedAt: { lt: cutoff } },
    data: {
      status: "FAILED",
      feedback: { note: "Correction interrompue (restart serveur). Resoumet le livrable." },
      correctedAt: new Date(),
    },
  })
  if (result.count > 0) {
    logger.warn("[REAPER] soumissions CORRECTING figées → FAILED", { count: result.count })
  }
  return result.count
}
