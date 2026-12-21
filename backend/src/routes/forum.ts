import { Router } from "express"
import { z } from "zod"
import { db } from "../lib/db"
import { authMiddleware } from "../middleware/auth"
import { logger } from "../lib/logger"
import { notifyPromoMembers } from "../lib/notify-promo"
import { hitRateLimit } from "../lib/rate-limit"

const router = Router()

const adminRoles = new Set(["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"])

const allowedCategories = ["ANNOUNCEMENT", "GENERAL", "HELP"] as const

type ForumCategory = (typeof allowedCategories)[number]

const createThreadSchema = z.object({
  promoId: z.string().min(1),
  title: z.string().min(1).max(160),
  content: z.string().min(1).max(10_000),
  category: z.enum(allowedCategories).optional(),
  moduleId: z.string().optional().nullable(),
})

const replySchema = z.object({
  content: z.string().min(1).max(10_000),
  parentId: z.string().min(1),
})

const updateSchema = z.object({
  title: z.string().min(1).max(160).optional(),
  content: z.string().min(1).max(10_000).optional(),
})

// Limite de fréquence des publications : 20 messages par 10 minutes et par utilisateur.
async function postingAllowed(userId: string): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const limiter = await hitRateLimit({ identifier: `forum-post:${userId}`, limit: 20, windowMs: 10 * 60_000 })
  return limiter.ok ? { ok: true } : { ok: false, retryAfter: limiter.retryAfter }
}

function canModerate(user: { role: string }) {
  return adminRoles.has(user.role)
}

function isOwnerOrModerator(user: { userId: string; role: string }, post: { userId: string }) {
  return post.userId === user.userId || canModerate(user)
}

// Promo de l'utilisateur (null si pas membre). Les learners sont scopés à
// leur promo ; les modérateurs peuvent voir/filtrer toutes les promos.
async function userPromoId(userId: string): Promise<string | null> {
  const m = await db.promoMember.findFirst({
    where: { userId },
    select: { promoId: true },
  })
  return m?.promoId ?? null
}

async function isPromoMember(userId: string, promoId: string): Promise<boolean> {
  const m = await db.promoMember.findFirst({
    where: { userId, promoId },
    select: { id: true },
  })
  return !!m
}

// Broadcast d'une annonce : notifie tous les membres de la promo (sauf
// l'auteur) — in-app + push + email. Appelé en fire-and-forget.
async function broadcastAnnouncement(
  promoId: string,
  authorId: string,
  title: string,
  content: string,
  postId: string
) {
  await notifyPromoMembers(promoId, {
    type: "announcement",
    title,
    message: content.slice(0, 200),
    link: `/dashboard/forum/${postId}`,
    excludeUserId: authorId,
  })
}

router.get("/", authMiddleware, async (req, res) => {
  try {
    const { promoId, parentId } = req.query
    let scopedPromoId: string | undefined
    if (canModerate(req.user!)) {
      scopedPromoId = promoId ? String(promoId) : undefined
    } else {
      const myPromo = await userPromoId(req.user!.userId)
      if (!myPromo) {
        res.json({ posts: [] })
        return
      }
      scopedPromoId = myPromo
    }
    const where = {
      parentId: parentId ? String(parentId) : null,
      isDeleted: false,
      ...(scopedPromoId ? { promoId: scopedPromoId } : {}),
    }
    const posts = await db.forumPost.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        _count: { select: { replies: { where: { isDeleted: false } } } },
      },
    })
    res.json({ posts })
  } catch (err) {
    logger.error("[FORUM_LIST]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const thread = await db.forumPost.findUnique({
      where: { id: req.params.id },
      include: {
        user: { select: { id: true, name: true, firstName: true } },
        replies: {
          where: { isDeleted: false },
          orderBy: { createdAt: "asc" },
          include: {
            user: { select: { id: true, name: true, firstName: true } },
            _count: { select: { replies: { where: { isDeleted: false } } } },
          },
        },
      },
    })
    if (!thread) {
      res.status(404).json({ error: "Discussion non trouvée." })
      return
    }
    // Un learner ne peut lire que les threads de sa promo.
    if (!canModerate(req.user!) && !(await isPromoMember(req.user!.userId, thread.promoId))) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }
    res.json({ thread })
  } catch (err) {
    logger.error("[FORUM_GET]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/threads", authMiddleware, async (req, res) => {
  try {
    const parsed = createThreadSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const { promoId, title, content, category, moduleId } = parsed.data

    // Une annonce notifie toute la promo par email et push : réservée aux modérateurs.
    if (category === "ANNOUNCEMENT" && !canModerate(req.user!)) {
      res.status(403).json({ error: "Seuls les modérateurs peuvent publier une annonce." })
      return
    }

    const allowed = await postingAllowed(req.user!.userId)
    if (!allowed.ok) {
      res.status(429).json({ error: `Trop de messages. Réessaie dans ${allowed.retryAfter}s.` })
      return
    }
    // Un learner ne peut poster que dans sa propre promo.
    if (!canModerate(req.user!) && !(await isPromoMember(req.user!.userId, promoId))) {
      res.status(403).json({ error: "Vous n'êtes pas membre de cette promo." })
      return
    }
    const post = await db.forumPost.create({
      data: {
        promoId,
        userId: req.user!.userId,
        title,
        content,
        category: (category as ForumCategory) || "GENERAL",
        moduleId: moduleId || null,
      },
      include: {
        user: { select: { id: true, name: true, firstName: true } },
      },
    })

    // Une annonce notifie tous les membres de la promo (in-app + push + email).
    if (post.category === "ANNOUNCEMENT") {
      broadcastAnnouncement(promoId, req.user!.userId, title, content, post.id).catch((err) =>
        logger.error("[FORUM_ANNOUNCE_BROADCAST]", {
          error: err instanceof Error ? err.message : String(err),
        })
      )
    }

    res.status(201).json({ post })
  } catch (err) {
    logger.error("[FORUM_CREATE_THREAD]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/replies", authMiddleware, async (req, res) => {
  try {
    const parsed = replySchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const { content, parentId } = parsed.data

    const allowed = await postingAllowed(req.user!.userId)
    if (!allowed.ok) {
      res.status(429).json({ error: `Trop de messages. Réessaie dans ${allowed.retryAfter}s.` })
      return
    }
    const parent = await db.forumPost.findUnique({
      where: { id: parentId },
      select: { promoId: true },
    })
    if (!parent) {
      res.status(404).json({ error: "Discussion parente non trouvée." })
      return
    }
    // Un learner ne peut répondre que dans un thread de sa promo.
    if (!canModerate(req.user!) && !(await isPromoMember(req.user!.userId, parent.promoId))) {
      res.status(403).json({ error: "Vous n'êtes pas membre de cette promo." })
      return
    }

    const post = await db.forumPost.create({
      data: {
        promoId: parent.promoId,
        userId: req.user!.userId,
        content,
        parentId,
      },
      include: {
        user: { select: { id: true, name: true, firstName: true } },
      },
    })

    res.status(201).json({ post })
  } catch (err) {
    logger.error("[FORUM_REPLY]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.patch("/:id", authMiddleware, async (req, res) => {
  try {
    const existing = await db.forumPost.findUnique({
      where: { id: req.params.id },
      select: { userId: true, parentId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Message non trouvé." })
      return
    }
    if (!isOwnerOrModerator(req.user!, existing)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    const parsed = updateSchema.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues.map((e) => e.message).join(", ") })
      return
    }

    const post = await db.forumPost.update({
      where: { id: req.params.id },
      data: parsed.data,
      include: {
        user: { select: { id: true, name: true, firstName: true } },
      },
    })
    res.json({ post })
  } catch (err) {
    logger.error("[FORUM_UPDATE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const existing = await db.forumPost.findUnique({
      where: { id: req.params.id },
      select: { userId: true },
    })
    if (!existing) {
      res.status(404).json({ error: "Message non trouvé." })
      return
    }
    if (!isOwnerOrModerator(req.user!, existing)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }

    await db.forumPost.update({
      where: { id: req.params.id },
      data: { isDeleted: true, content: "[supprimé]" },
    })
    res.status(204).send()
  } catch (err) {
    logger.error("[FORUM_DELETE]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/:id/pin", authMiddleware, async (req, res) => {
  try {
    if (!canModerate(req.user!)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }
    const post = await db.forumPost.update({
      where: { id: req.params.id },
      data: { isPinned: true },
    })
    res.json({ post })
  } catch (err) {
    logger.error("[FORUM_PIN]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

router.post("/:id/unpin", authMiddleware, async (req, res) => {
  try {
    if (!canModerate(req.user!)) {
      res.status(403).json({ error: "Accès interdit." })
      return
    }
    const post = await db.forumPost.update({
      where: { id: req.params.id },
      data: { isPinned: false },
    })
    res.json({ post })
  } catch (err) {
    logger.error("[FORUM_UNPIN]", { error: err instanceof Error ? err.message : String(err) })
    res.status(500).json({ error: "Erreur serveur." })
  }
})

export default router
