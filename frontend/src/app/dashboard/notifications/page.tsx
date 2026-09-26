"use client"
import { apiFetch, apiUrl } from "@/lib/api"
import { useAppStore } from "@/lib/store"
import type { Notif } from "@/lib/store"

import { useTranslations } from "next-intl"
import { useEffect, useCallback } from "react"
import { Bell, Clock, CheckCircle2, Unlock, Trophy, AlertTriangle, Megaphone, Calendar, Sparkles } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { LoadingSpinner } from "@/components/loading-spinner"
import PushSubscriber from "@/components/PushSubscriber"

type NotifType = Notif["type"]

const notifConfig: Record<NotifType, { icon: typeof Bell; color: string; bg: string }> = {
  deadline: { icon: Clock, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  unlocked: { icon: Unlock, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  passed: { icon: CheckCircle2, color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  failed: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  alert: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  trophy: { icon: Trophy, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  announcement: { icon: Megaphone, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  event: { icon: Calendar, color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
  track_request: { icon: Sparkles, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
}

export default function NotificationsPage() {
  const t = useTranslations("notifications")

  const timeAgo = (date: Date) => {
    const diff = Date.now() - date.getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return t("time_just_now")
    if (mins < 60) return t("time_minutes_ago", { count: mins })
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return t("time_hours_ago", { count: hrs })
    return t("time_days_ago", { count: Math.floor(hrs / 24) })
  }
  const notifs = useAppStore((s) => s.notifications)
  const loaded = useAppStore((s) => s.notificationsLoaded)
  const setNotifications = useAppStore((s) => s.setNotifications)
  const storeMarkAllRead = useAppStore((s) => s.markAllRead)

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/api/notifications", { cache: "no-store" })
      if (res.ok) {
        const data = (await res.json()) as { notifications: Notif[] }
        setNotifications(data.notifications)
      }
    } catch {
      // ignore
    }
  }, [setNotifications])

  useEffect(() => {
    load()

    const es = new EventSource(apiUrl("/api/notifications/stream"), { withCredentials: true })
    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as { type: string; notifications?: Notif[] }
        if (event.type === "notifications" && event.notifications?.length) {
          const existing = new Set(notifs.map((n) => n.id))
          const fresh = event.notifications.filter((n) => !existing.has(n.id))
          setNotifications([...fresh, ...notifs])
        }
      } catch {
        // ignore malformed events
      }
    }
    es.onerror = () => es.close()
    return () => es.close()
  }, [load, notifs, setNotifications])

  const markAllRead = async () => {
    await apiFetch("/api/notifications", { method: "PATCH" })
    storeMarkAllRead()
  }

  const unread = notifs.filter((n) => !n.readAt).length

  if (!loaded) {
    return (
      <div className="p-4 md:p-8 max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
          <Bell className="w-6 h-6" />
          Notifications
        </h1>
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
            <Bell className="w-6 h-6" />
            {t("title")}
          </h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {unread > 0 ? t(unread === 1 ? "unread_one" : "unread_other", { count: unread }) : t("all_caught_up")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <PushSubscriber />
          {unread > 0 && (
            <button
              onClick={markAllRead}
              className="text-xs px-3 py-2 rounded-lg border transition-colors hover:opacity-80"
              style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
            >
              {t("mark_all_read")}
            </button>
          )}
        </div>
      </div>

      {notifs.length === 0 ? (
        <EmptyState
          title={t("empty_title")}
          description={t("empty_description")}
          icon={<Bell className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
        />
      ) : (
        <div className="space-y-3">
          {notifs.map((notif) => {
            const cfg = notifConfig[notif.type] ?? notifConfig.alert
            const read = Boolean(notif.readAt)
            return (
              <div
                key={notif.id}
                className="flex items-start gap-4 border rounded-2xl p-5 transition-all"
                style={{
                  background: read ? "var(--surface)" : cfg.bg,
                  borderColor: read ? "var(--border)" : cfg.color + "40",
                }}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: cfg.bg }}
                >
                  <cfg.icon className="w-5 h-5" style={{ color: cfg.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold">{notif.title}</span>
                    {!read && (
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: cfg.color }}
                      />
                    )}
                  </div>
                  {notif.message && (
                    <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                      {notif.message}
                    </p>
                  )}
                </div>
                <div className="text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {timeAgo(new Date(notif.createdAt))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
