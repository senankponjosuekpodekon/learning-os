import { Router } from "express"
import multer from "multer"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { hitRateLimit } from "../lib/rate-limit"
import { db } from "../lib/db"
import {
  validateUpload,
  safeUploadFilename,
  storeUpload,
  uploadPublicUrl,
  getUploadBuffer,
} from "../lib/uploads"

const router = Router()

const storage = multer.memoryStorage()

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
})

const allowedFields = ["cv", "coverLetter", "internshipAgreement", "identity", "other"]

// Rôles autorisés à lire l'upload d'un tiers (ex. pédagogue qui consulte une
// convention de stage, admin en modération).
const FULL_ACCESS_ROLES = new Set(["ADMIN", "SUPER_ADMIN"])
// Pédagogue et reviewer ne lisent que les fichiers rattachés à une soumission ou à une convention de stage
// (jamais une pièce d'identité ou un CV non partagé).
const SCOPED_ROLES = new Set(["PEDAGOGUE", "REVIEWER"])

async function staffMayRead(ownerId: string, filename: string): Promise<boolean> {
  const suffix = `${ownerId}/${filename}`
  const [submission, internship] = await Promise.all([
    db.submission.findFirst({ where: { userId: ownerId, fileUrl: { endsWith: suffix } }, select: { id: true } }),
    db.internship.findFirst({ where: { userId: ownerId, agreementUrl: { endsWith: suffix } }, select: { id: true } }),
  ])
  return Boolean(submission || internship)
}

router.post("/", authMiddleware, async (req, res, next) => {
  try {
    const limiter = await hitRateLimit({ identifier: `upload:${req.user!.userId}`, limit: 10, windowMs: 10 * 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop d'uploads. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }
    // Plafond quotidien : borne le stockage qu'un compte peut consommer.
    const daily = await hitRateLimit({ identifier: `upload-day:${req.user!.userId}`, limit: 40, windowMs: 24 * 60 * 60_000 })
    if (!daily.ok) {
      res.status(429).json({ error: "Quota quotidien d'uploads atteint." })
      return
    }
    next()
  } catch {
    next()
  }
}, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "Aucun fichier fourni." })
      return
    }

    const { type } = req.body
    if (!allowedFields.includes(type)) {
      res.status(400).json({ error: "Type de document inconnu." })
      return
    }

    const validation = validateUpload(req.file.originalname, req.file.mimetype, req.file.buffer)
    if (!validation.ok) {
      res.status(400).json({ error: validation.reason })
      return
    }

    const filename = safeUploadFilename(req.file.originalname)
    await storeUpload(req.user!.userId, filename, req.file.buffer, req.file.mimetype)

    // Origin dérivée de la requête (trust proxy actif) — pas d'APP_URL qui
    // pointerait vers le frontend alors que le fichier est servi par l'API.
    const origin = `${req.protocol}://${req.get("host")}`
    const publicUrl = uploadPublicUrl(req.user!.userId, filename, origin)

    res.status(201).json({
      url: publicUrl,
      filename,
      originalName: req.file.originalname,
      size: req.file.size,
      type,
    })
  } catch (err) {
    logger.error("[UPLOAD]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de l'upload." })
  }
})

// Téléchargement authentifié : propriétaire ou rôle staff.
// Content-Disposition: attachment → le fichier n'est jamais exécuté/rendu
// inline sur le domaine API (protection XSS stocké).
router.get("/file/:ownerId/:filename", authMiddleware, async (req, res) => {
  try {
    const { ownerId, filename } = req.params

    const isOwner = ownerId === req.user!.userId
    const allowed =
      isOwner ||
      FULL_ACCESS_ROLES.has(req.user!.role) ||
      (SCOPED_ROLES.has(req.user!.role) && (await staffMayRead(ownerId, filename)))
    if (!allowed) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const limiter = await hitRateLimit({ identifier: `download:${req.user!.userId}`, limit: 60, windowMs: 60_000 })
    if (!limiter.ok) {
      res.status(429).json({ error: `Trop de requêtes. Réessaie dans ${limiter.retryAfter}s.` })
      return
    }

    const file = await getUploadBuffer(ownerId, filename)
    if (!file) {
      res.status(404).json({ error: "Fichier introuvable." })
      return
    }

    res.setHeader("Content-Type", file.contentType)
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(filename)}"`)
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.setHeader("Cache-Control", "private, max-age=300")
    res.send(file.buffer)
  } catch (err) {
    logger.error("[UPLOAD_DOWNLOAD]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors du téléchargement." })
  }
})

export default router
