"use client"

import { useEffect, useState, useCallback } from "react"
import { Bell, Clock, CheckCircle2, Unlock, Trophy, AlertTriangle, Loader2 } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type NotifType = "deadline" | "unlocked" | "passed" | "failed" | "alert" | "trophy"

type Notif = {
  id: string
  type: NotifType
  title: string
  message: string | null
  link: string | null
  readAt: string | null
  createdAt: string
}

const notifConfig: Record<NotifType, { icon: typeof Bell; color: string; bg: string }> = {
  deadline: { icon: Clock, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  unlocked: { icon: Unlock, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  passed: { icon: CheckCircle2, color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  failed: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  alert: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  trophy: { icon: Trophy, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
}

function timeAgo(date: Date) {
  const diff = Date.now() - date.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "à l'instant"
  if (mins < 60) return `il y a ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `il y a ${hrs}h`
  return `il y a ${Math.floor(hrs / 24)}j`
}

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState<Notif[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/api/notifications`, { credentials: "include", cache: "no-store" })
      if (res.ok) {
        const data = (await res.json()) as { notifications: Notif[] }
        setNotifs(data.notifications)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()

    const es = new EventSource(`${apiUrl}/api/notifications/stream`, { withCredentials: true })
    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as { type: string; notifications?: Notif[] }
        if (event.type === "notifications" && event.notifications?.length) {
          setNotifs((prev) => {
            const existing = new Set(prev.map((n) => n.id))
            const fresh = event.notifications!.filter((n) => !existing.has(n.id))
            return [...fresh, ...prev]
          })
        }
      } catch {
        // ignore malformed events
      }
    }
    es.onerror = () => es.close()
    return () => es.close()
  }, [load])

  const markAllRead = async () => {
    await fetch(`${apiUrl}/api/notifications`, { method: "PATCH", credentials: "include" })
    setNotifs((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })))
  }

  const unread = notifs.filter((n) => !n.readAt).length

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
            <Bell className="w-6 h-6" />
            Notifications
          </h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {loading ? "Chargement…" : unread > 0 ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est à jour"}
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={markAllRead}
            className="text-xs px-3 py-2 rounded-lg border transition-colors hover:opacity-80"
            style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
          >
            Tout marquer comme lu
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: "var(--primary)" }} />
        </div>
      ) : notifs.length === 0 ? (
        <div
          className="border rounded-2xl p-12 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <Bell className="w-10 h-10 mx-auto mb-3 opacity-20" />
          <div className="font-medium mb-1">Aucune notification</div>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Les alertes deadline, modules débloqués et résultats apparaissent ici.
          </div>
        </div>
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
