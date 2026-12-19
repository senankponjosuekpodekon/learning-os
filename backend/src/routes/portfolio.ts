import { Router } from "express"
import { z } from "zod"
import type { Prisma } from "@prisma/client"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"

const router = Router()

const ARTIFACT_TYPES = ["RESUME", "COVER_LETTER", "IDENTITY_STATEMENT", "PITCH", "STAR_STORY", "JOB_PLAN", "OTHER"] as const

const createSchema = z.object({
  type: z.enum(ARTIFACT_TYPES),
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

const newVersionSchema = createSchema.extend({
  parentId: z.string().min(1),
})

// Liste les artefacts de l'apprenant — dernière version de chaque chaîne, groupée par type.
router.get("/", authMiddleware, async (req, res) => {
  try {
    const artifacts = await db.artifact.findMany({
      where: { userId: req.user!.userId },
      orderBy: [{ type: "asc" }, { version: "desc" }, { createdAt: "desc" }],
    })

    // Racines = artefacts sans parent ; on attache leurs versions.
    const roots = artifacts.filter((a) => !a.parentId)
    const byParent = new Map<string, typeof artifacts>()
    for (const a of artifacts) {
      if (!a.parentId) continue
      const list = byParent.get(a.parentId) ?? []
      list.push(a)
      byParent.set(a.parentId, list)
    }

    const portfolio = roots.map((root) => ({
      ...root,
      versions: (byParent.get(root.id) ?? []).sort((a, b) => b.version - a.version),
    }))

    res.json({ portfolio })
  } catch (err) {
    logger.error("[PORTFOLIO_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

// Crée un artefact (v1) ou une nouvelle version si parentId fourni.
router.post("/", authMiddleware, async (req, res) => {
  try {
    const isVersion = typeof req.body?.parentId === "string" && req.body.parentId.length > 0
    const parsed = (isVersion ? newVersionSchema : createSchema).safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: "Données invalides.", details: parsed.error.flatten() })
      return
    }
    const { type, title, content, metadata } = parsed.data

    let version = 1
    let parentId: string | null = null

    if (isVersion) {
      const requestedParentId = String(req.body.parentId)
      const parent = await db.artifact.findFirst({
        where: { id: requestedParentId, userId: req.user!.userId },
      })
      if (!parent) {
        res.status(404).json({ error: "Artefact parent introuvable." })
        return
      }
      // La racine de la chaîne porte les versions (parentId pointe toujours vers la racine).
      const rootId = parent.parentId ?? parent.id
      parentId = rootId
      const max = await db.artifact.aggregate({
        where: { userId: req.user!.userId, OR: [{ id: rootId }, { parentId: rootId }] },
        _max: { version: true },
      })
      version = (max._max.version ?? 0) + 1
    }

    const artifact = await db.artifact.create({
      data: {
        userId: req.user!.userId,
        type,
        title,
        content,
        version,
        parentId,
        metadata: metadata as Prisma.InputJsonValue | undefined,
      },
    })

    res.status(201).json({ artifact })
  } catch (err) {
    logger.error("[PORTFOLIO_POST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur lors de la création." })
  }
})

// Historique des versions d'un artefact (chaîne complète depuis la racine).
router.get("/:id/versions", authMiddleware, async (req, res) => {
  try {
    const artifact = await db.artifact.findFirst({
      where: { id: req.params.id, userId: req.user!.userId },
    })
    if (!artifact) {
      res.status(404).json({ error: "Artefact introuvable." })
      return
    }
    const rootId = artifact.parentId ?? artifact.id
    const versions = await db.artifact.findMany({
      where: { userId: req.user!.userId, OR: [{ id: rootId }, { parentId: rootId }] },
      orderBy: { version: "asc" },
    })
    res.json({ versions })
  } catch (err) {
    logger.error("[PORTFOLIO_VERSIONS]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const artifact = await db.artifact.findFirst({
      where: { id: req.params.id, userId: req.user!.userId },
    })
    if (!artifact) {
      res.status(404).json({ error: "Artefact introuvable." })
      return
    }
    // Supprime la chaîne complète si c'est une racine, sinon juste la version.
    await db.artifact.deleteMany({
      where: { userId: req.user!.userId, OR: [{ id: artifact.id }, { parentId: artifact.id }] },
    })
    res.json({ deleted: true })
  } catch (err) {
    logger.error("[PORTFOLIO_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
