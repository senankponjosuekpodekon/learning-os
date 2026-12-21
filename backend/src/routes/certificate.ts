import { Router } from "express"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { generateCertificatePdf, issueCertificate } from "../lib/certificate"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { clientIp } from "../lib/client-ip"

const router = Router()

router.get("/generate", authMiddleware, async (req, res) => {
  try {
    const limiter = await hitRateLimit({ identifier: `certificate:${req.user!.userId}`, limit: 3, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de demandes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const enrollment = await db.enrollment.findFirst({
      where: { userId: req.user!.userId, isActive: true },
      include: {
        track: { include: { domain: true } },
        gpa: true,
        seriousnessScore: true,
        moduleProgresses: { where: { status: "COMPLETED" } },
      },
    })

    if (!enrollment) {
      res.status(404).json({ error: "Aucun parcours actif." })
      return
    }

    const gpa = enrollment.gpa?.currentGpa ?? 0
    if (gpa < enrollment.track.minGpaForCert) {
      res.status(403).json({ error: `GPA insuffisant. Minimum requis : ${enrollment.track.minGpaForCert}` })
      return
    }

    const completedModules = enrollment.moduleProgresses.length
    const seriousness = enrollment.seriousnessScore?.total ?? 100

    const certificate = await issueCertificate({
      userId: req.user!.userId,
      trackId: enrollment.trackId,
      enrollmentId: enrollment.id,
      finalGpa: gpa,
      seriousnessScore: seriousness,
      completedModules,
    })

    res.redirect(303, certificate.certificateUrl)
  } catch (err) {
    logger.error("[CERTIFICATE_ERROR]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération." })
  }
})

router.get("/verify/:code", async (req, res) => {
  try {
    // Endpoint public de vérification — rate-limit par IP pour limiter
    // l'énumération des codes (même si l'espace est large).
    const ip = clientIp(req)
    const limiter = await hitRateLimit({ identifier: `cert-verify:${ip}`, limit: 30, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const certificate = await db.certificate.findUnique({
      where: { verificationCode: req.params.code.toUpperCase() },
    })

    if (!certificate) {
      res.status(404).json({ error: "Certificat introuvable." })
      return
    }

    const [holder, track] = await Promise.all([
      db.user.findUnique({ where: { id: certificate.userId }, select: { name: true } }),
      db.track.findUnique({ where: { id: certificate.trackId }, select: { name: true, targetJob: true } }),
    ])

    // Preuves de travail : artefacts des guided projects complétés dans la track certifiée.
    // C'est ce qui différencie le certificat d'un simple PDF — l'employeur voit CE qui a été construit.
    // SCOPÉ à la track : un lien de certificat ne doit pas exposer les projets d'autres tracks.
    const levels = await db.level.findMany({ where: { trackId: certificate.trackId }, select: { id: true } })
    const modules = await db.module.findMany({ where: { levelId: { in: levels.map((l) => l.id) } }, select: { id: true } })
    const trackProjects = await db.guidedProject.findMany({
      where: { moduleId: { in: modules.map((m) => m.id) } },
      select: { id: true },
    })
    const trackProjectIds = new Set(trackProjects.map((p) => p.id))
    const learnerArtifacts = await db.artifact.findMany({
      where: { userId: certificate.userId, type: "PROJECT_WORKSPACE" },
      select: { id: true, title: true, version: true, metadata: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 50,
    })
    const artifacts = learnerArtifacts.filter((a) => {
      const projectId = (a.metadata as { projectId?: string } | null)?.projectId
      return projectId ? trackProjectIds.has(projectId) : false
    })

    res.json({ certificate, holder, track, artifacts })
  } catch (err) {
    logger.error("[certificate] verify failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Contenu d'un artefact de preuve — public par la même clé que le certificat :
// celui qui possède le lien de vérification peut inspecter ce qui a été construit.
// Le contenu du workspace n'est jamais renvoyé dans la liste (taille), seulement ici.
router.get("/verify/:code/artifacts/:artifactId", async (req, res) => {
  try {
    const ip = clientIp(req)
    const limiter = await hitRateLimit({ identifier: `cert-verify:${ip}`, limit: 30, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const certificate = await db.certificate.findUnique({
      where: { verificationCode: req.params.code.toUpperCase() },
    })
    if (!certificate) {
      res.status(404).json({ error: "Certificat introuvable." })
      return
    }

    const artifact = await db.artifact.findFirst({
      where: { id: req.params.artifactId, userId: certificate.userId, type: "PROJECT_WORKSPACE" },
    })
    if (!artifact) {
      res.status(404).json({ error: "Artefact introuvable." })
      return
    }

    // Même scoping que la liste : l'artefact doit appartenir à un projet de la track certifiée.
    const artifactProjectId = (artifact.metadata as { projectId?: string } | null)?.projectId
    const artifactProject = artifactProjectId
      ? await db.guidedProject.findUnique({ where: { id: artifactProjectId }, select: { module: { select: { levelRef: { select: { trackId: true } } } } } })
      : null
    if (!artifactProject || artifactProject.module?.levelRef?.trackId !== certificate.trackId) {
      res.status(404).json({ error: "Artefact introuvable." })
      return
    }

    let files: unknown = []
    try {
      files = JSON.parse(artifact.content)
    } catch {
      files = []
    }
    res.json({ id: artifact.id, title: artifact.title, version: artifact.version, metadata: artifact.metadata, updatedAt: artifact.updatedAt, files })
  } catch (err) {
    logger.error("[certificate] verify artifact failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Téléchargement du PDF : authentifié — le PDF est un document personnel
// (nom, scores) et sa génération (Chromium) est coûteuse en CPU.
router.get("/:code", authMiddleware, async (req, res) => {
  try {
    const certificate = await db.certificate.findUnique({
      where: { verificationCode: req.params.code },
      include: {
        user: true,
        track: { include: { domain: true } },
      },
    })

    if (!certificate) {
      res.status(404).json({ error: "Certificat introuvable." })
      return
    }

    const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(req.user!.role)
    if (certificate.userId !== req.user!.userId && !isAdmin) {
      res.status(403).json({ error: "Ce certificat ne t'appartient pas." })
      return
    }

    const limiter = await hitRateLimit({ identifier: `cert-pdf:${req.user!.userId}`, limit: 10, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de téléchargements. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const issuedAt = new Date(certificate.issuedAt).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })

    const completedModules = certificate.enrollmentId
      ? await db.moduleProgress.count({
          where: { enrollmentId: certificate.enrollmentId, status: "COMPLETED" },
        })
      : 0

    const pdf = await generateCertificatePdf({
      name: certificate.user.name ?? `${certificate.user.firstName} ${certificate.user.lastName}`,
      trackName: certificate.track.name,
      domainName: certificate.track.domain.name,
      targetJob: certificate.track.targetJob,
      gpa: certificate.finalGpa,
      seriousness: certificate.seriousnessScore,
      completedModules,
      verificationCode: certificate.verificationCode,
      verificationUrl: `${process.env.APP_URL ?? "https://learning-os.com"}/verify/${certificate.verificationCode}`,
      issuedAt,
    })

    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `inline; filename="certificat-learning-os-${certificate.verificationCode}.pdf"`)
    res.send(pdf)
  } catch (err) {
    logger.error("[certificate] pdf generation failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la génération du certificat." })
  }
})

export default router
