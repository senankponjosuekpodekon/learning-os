import { db } from "./db"
import { logger } from "./logger"
import { sendNotificationEmail } from "./email"
import { sendPushToUser } from "../routes/push"
import { pingNotifications, pingNotificationsMany } from "./notification-events"

// Notifie tous les membres d'une promo — in-app (createMany) + push + email.
// excludeUserId permet de ne pas notifier l'auteur de l'action.
// Fire-and-forget : à appeler avec .catch() depuis la route.
export async function notifyPromoMembers(
  promoId: string,
  opts: {
    type: string
    title: string
    message?: string | null
    link?: string | null
    excludeUserId?: string
  }
) {
  const members = await db.promoMember.findMany({
    where: {
      promoId,
      ...(opts.excludeUserId ? { userId: { not: opts.excludeUserId } } : {}),
    },
    include: { user: { select: { id: true, email: true, name: true } } },
  })
  if (members.length === 0) return

  await db.notification.createMany({
    data: members.map((m) => ({
      userId: m.userId,
      type: opts.type,
      title: opts.title,
      message: opts.message ?? null,
      link: opts.link ?? null,
    })),
  })
  pingNotificationsMany(members.map((m) => m.userId))

  for (const m of members) {
    sendPushToUser(m.userId, {
      title: opts.title,
      message: opts.message,
      link: opts.link,
      type: opts.type,
    }).catch(() => null)
    if (m.user.email) {
      sendNotificationEmail({
        to: m.user.email,
        name: m.user.name,
        title: opts.title,
        message: opts.message,
        link: opts.link,
        userId: m.userId,
      }).catch((err) =>
        logger.error("[NOTIFY_PROMO_EMAIL]", {
          error: err instanceof Error ? err.message : String(err),
        })
      )
    }
  }
}

// Notifie un utilisateur unique — in-app + push + email.
// Fire-and-forget : à appeler avec .catch() depuis la route.
export async function notifyUser(
  userId: string,
  opts: {
    type: string
    title: string
    message?: string | null
    link?: string | null
  }
) {
  await db.notification.create({
    data: {
      userId,
      type: opts.type,
      title: opts.title,
      message: opts.message ?? null,
      link: opts.link ?? null,
    },
  })
  pingNotifications(userId)

  sendPushToUser(userId, {
    title: opts.title,
    message: opts.message,
    link: opts.link,
    type: opts.type,
  }).catch(() => null)

  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true } })
  if (user?.email) {
    sendNotificationEmail({
      to: user.email,
      name: user.name,
      title: opts.title,
      message: opts.message,
      link: opts.link,
      userId,
    }).catch((err) =>
      logger.error("[NOTIFY_USER_EMAIL]", {
        error: err instanceof Error ? err.message : String(err),
      })
    )
  }
}
