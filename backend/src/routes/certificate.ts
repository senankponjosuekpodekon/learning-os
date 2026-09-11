import { Router } from "express"
import { db } from "../lib/db"
import { generateCertificatePdf } from "../lib/certificate"
import { logger } from "../lib/logger"

const router = Router()

router.get("/verify/:code", async (req, res) => {
  try {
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

    res.json({ certificate, holder, track })
  } catch (err) {
    logger.error("[certificate] verify failed", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:code", async (req, res) => {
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
