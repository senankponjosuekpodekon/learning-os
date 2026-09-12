import webPush from "web-push"
import { logger } from "./logger"

const vapidPublic = process.env.VAPID_PUBLIC_KEY
const vapidPrivate = process.env.VAPID_PRIVATE_KEY
const contact = process.env.VAPID_CONTACT || "mailto:contact@learning-os.com"

export const isPushConfigured = !!(vapidPublic && vapidPrivate)

if (vapidPublic && vapidPrivate) {
  webPush.setVapidDetails(contact, vapidPublic, vapidPrivate)
} else {
  logger.warn("[PUSH] VAPID non configuré. Notifications push désactivées.")
}

export async function sendPush(subscription: webPush.PushSubscription, payload: Record<string, unknown>) {
  if (!isPushConfigured) return
  try {
    await webPush.sendNotification(subscription, JSON.stringify(payload))
  } catch (err) {
    logger.error("[PUSH]", { error: err instanceof Error ? err.message : String(err) })
    throw err
  }
}
