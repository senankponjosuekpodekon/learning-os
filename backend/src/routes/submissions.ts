import { Router } from "express"
import { z } from "zod"
import { randomUUID } from "node:crypto"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { emitSubmissionEvent, subscribeToSubmission, registerChannelOwner, getChannelOwner } from "../lib/submission-events"
import { processSubmissionAsync } from "../lib/submission-processor"
import { isAllowedFileUrl } from "../lib/moulinette"
import { hitRateLimit } from "../lib/rate-limit"

const router = Router()

const createSchema = z.object({
  moduleId: z.string().min(1),
  githubUrl: z.string().nullable().default(null),
  fileUrl: z.string().nullable().default(null),
  content: z.string().max(30_000).nullable().default(null),
  artifactId: z.string().nullable().default(null),
  clientRequestId: z.string().optional(),
})

router.get("/live", authMiddleware, (req, res) => {
  const channel = typeof req.query.requestId === "string" ? req.query.requestId : ""
  if (!channel) {
    res.status(400).json({ error: "requestId requis" })
    return
  }

  // Le canal appartient à un learner précis — seuls lui et un admin peuvent écouter.
  // Fail-closed : canal inconnu/expiré → 404 (évite qu'un user authentifié
  // écoute le flux d'un autre après restart ou TTL expiré).
  const owner = getChannelOwner(channel)
  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(req.user!.role)
  if (!owner) {
    res.status(404).json({ error: "Flux introuvable ou expiré." })
    return
  }
  if (owner !== req.user!.userId && !isAdmin) {
    res.status(403).json({ error: "Ce flux de correction ne t'appartient pas." })
    return
  }

  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  })

  const send = (event: unknown) => {
    try {
      res.write(`data: ${JSON.stringify(event)}\n\n`)
    } catch {
      unsubscribe()
    }
  }

  const unsubscribe = subscribeToSubmission(channel, send)
  send({ type: "CONNECTED" })

  req.on("close", () => unsubscribe())
})

router.post("/create", authMiddleware, async (req, res) => {
  let liveChannel: string | null = null
  try {
    const limiter = await hitRateLimit({ identifier: `submission:${req.user!.userId}`, limit: 3, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de soumissions. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const parsed = createSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides." })
      return
    }

    const { moduleId, githubUrl, fileUrl, content, artifactId, clientRequestId } = parsed.data

    // Anti-SSRF : fileUrl ne peut venir que de nos propres uploads.
    if (fileUrl && !isAllowedFileUrl(fileUrl)) {
      res.status(400).json({ error: "L'URL du fichier doit provenir des uploads de la plateforme." })
      return
    }

    // Un artifact soumis doit appartenir au demandeur.
    if (artifactId) {
      const artifact = await db.artifact.findFirst({ where: { id: artifactId, userId: req.user!.userId } })
      if (!artifact) {
        res.status(404).json({ error: "Artifact introuvable dans ton portfolio." })
        return
      }
    }

    const channel: string = clientRequestId || randomUUID()
    liveChannel = channel
    registerChannelOwner(channel, req.user!.userId)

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
    if (!moduleData) {
      res.status(404).json({ error: "Module introuvable." })
      return
    }

    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user?.userId, isActive: true, trackId: moduleData.levelRef.trackId },
      include: { track: true, gpa: true, seriousnessScore: true },
    })

    if (!enrollment) {
      res.status(403).json({ error: "Tu n'es pas inscrit sur le parcours de ce module." })
      return
    }

    const progress = await db.moduleProgress.findUnique({
      where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
    })

    if (!progress || progress.status === "LOCKED") {
      res.status(403).json({ error: "Module verrouillé ou non débloqué." })
      return
    }

    // Le type de livrable attendu dépend du module : CODE exige un dépôt GitHub,
    // les autres acceptent fichier, texte ou artifact portfolio.
    if (moduleData.deliverableType === "CODE" && !githubUrl) {
      res.status(400).json({ error: "Ce module attend un dépôt GitHub." })
      return
    }
    if (moduleData.deliverableType !== "CODE" && !githubUrl && !fileUrl && !content && !artifactId) {
      res.status(400).json({ error: "Ajoute un livrable : fichier, texte ou artifact du portfolio." })
      return
    }

    // ── Créer la soumission ────────────────────────────────────────────────────
    const submission = await db.submission.create({
      data: {
        userId: req.user!.userId,
        moduleId,
        examId: moduleData.exams[0]?.id ?? null,
        githubUrl: githubUrl ?? null,
        fileUrl: fileUrl ?? null,
        content: content ?? null,
        artifactId: artifactId ?? null,
        status: "CORRECTING",
      },
    })

    emitSubmissionEvent(channel, { type: "START", message: `Correction du module ${moduleData.code}` })

    processSubmissionAsync({
      submissionId: submission.id,
      userId: req.user!.userId,
      moduleId,
      moduleData,
      enrollment,
      progress,
      githubUrl,
      fileUrl,
      content,
      artifactId,
      channel,
    }).catch((err) => {
      logger.error("[submissions] create failed", { error: err instanceof Error ? err.message : String(err) })
      if (liveChannel) {
        emitSubmissionEvent(liveChannel, { type: "ERROR", message: "La correction a échoué. Réessaie dans quelques minutes." })
      }
    })

    res.json({
      success: true,
      submissionId: submission.id,
      requestId: channel,
      status: "CORRECTING",
      message: "La correction est en cours. Relie-toi au stream /live ou rafraîchis la soumission.",
    })
  } catch (err) {
    logger.error("[submissions] create failed", { error: err instanceof Error ? err.message : String(err) })
    if (liveChannel) {
      emitSubmissionEvent(liveChannel, { type: "ERROR", message: "La correction a échoué. Réessaie dans quelques minutes." })
    }
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
