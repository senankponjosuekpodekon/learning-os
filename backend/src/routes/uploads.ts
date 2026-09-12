import { Router } from "express"
import multer from "multer"
import path from "path"
import fs from "fs"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { s3, uploadFileToS3 } from "../lib/s3"

const router = Router()

const storage = multer.memoryStorage()

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error("Type de fichier non autorisé."))
    }
  },
})

const allowedFields = ["cv", "coverLetter", "internshipAgreement", "identity", "other"]

router.post("/", authMiddleware, upload.single("file"), async (req, res) => {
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

    const ext = path.extname(req.file.originalname) || ".bin"
    const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`
    const key = `uploads/${req.user!.userId}/${filename}`

    let publicUrl: string

    if (s3) {
      publicUrl = await uploadFileToS3(key, req.file.buffer, req.file.mimetype)
    } else {
      const localDir = "uploads"
      fs.mkdirSync(localDir, { recursive: true })
      const localPath = path.join(localDir, filename)
      fs.writeFileSync(localPath, req.file.buffer)
      publicUrl = `${process.env.APP_URL || "http://localhost:4000"}/uploads/${filename}`
    }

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

export default router
