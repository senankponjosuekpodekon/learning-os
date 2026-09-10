import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Bell, Clock, CheckCircle2, Unlock, Trophy, AlertTriangle } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type NotifType = "deadline" | "unlocked" | "passed" | "failed" | "alert"

type Notif = {
  id: string
  type: NotifType
  title: string
  body: string
  date: Date
  read: boolean
}

function buildNotifications(
  progresses: Array<{
    status: string
    deadline?: string | null
    completedAt?: string | null
    unlockedAt?: string | null
    module: { title: string; code: string }
    lastScore?: number | null
  }>,
  seriousness: number | null
): Notif[] {
  const notifs: Notif[] = []
  const now = new Date()

  for (const p of progresses) {
    if (p.status === "IN_PROGRESS" && p.deadline) {
      const diff = new Date(p.deadline).getTime() - now.getTime()
      const hours = diff / 1000 / 3600
      if (hours > 0 && hours <= 48) {
        notifs.push({
          id: `deadline-${p.module.code}`,
          type: "deadline",
          title: `Deadline dans ${Math.round(hours)}h`,
          body: `Le module "${p.module.title}" doit être soumis avant ${new Date(p.deadline).toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}.`,
          date: new Date(p.deadline),
          read: false,
        })
      }
    }

    if ((p.status === "AVAILABLE" || p.status === "UNLOCKED") && p.unlockedAt) {
      const days = (now.getTime() - new Date(p.unlockedAt).getTime()) / 1000 / 3600 / 24
      if (days < 3) {
        notifs.push({
          id: `unlocked-${p.module.code}`,
          type: "unlocked",
          title: "Nouveau module débloqué !",
          body: `"${p.module.title}" est maintenant disponible. Lance-toi !`,
          date: new Date(p.unlockedAt),
          read: false,
        })
      }
    }

    if (p.status === "COMPLETED" && p.completedAt) {
      const days = (now.getTime() - new Date(p.completedAt).getTime()) / 1000 / 3600 / 24
      if (days < 7) {
        notifs.push({
          id: `passed-${p.module.code}`,
          type: "passed",
          title: "Module validé ✓",
          body: `Tu as validé "${p.module.title}" avec ${p.lastScore}/20. Ton GPA a été mis à jour.`,
          date: new Date(p.completedAt),
          read: true,
        })
      }
    }

    if (p.status === "FAILED" && p.completedAt) {
      const days = (now.getTime() - new Date(p.completedAt).getTime()) / 1000 / 3600 / 24
      if (days < 7) {
        notifs.push({
          id: `failed-${p.module.code}`,
          type: "failed",
          title: "Module non validé",
          body: `"${p.module.title}" n'a pas été validé (score: ${p.lastScore}/20). Tu peux re-soumettre.`,
          date: new Date(p.completedAt),
          read: false,
        })
      }
    }
  }

  if (seriousness !== null && seriousness < 60) {
    notifs.push({
      id: "alert-seriousness",
      type: "alert",
      title: "Score de sérieux en baisse",
      body: `Ton score de sérieux est à ${seriousness}/100. Les deadlines manquées impactent ton accès aux révisions.`,
      date: new Date(),
      read: false,
    })
  }

  return notifs.sort((a, b) => b.date.getTime() - a.date.getTime())
}

const notifConfig: Record<NotifType, { icon: typeof Bell; color: string; bg: string }> = {
  deadline: { icon: Clock, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  unlocked: { icon: Unlock, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  passed: { icon: CheckCircle2, color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  failed: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  alert: { icon: AlertTriangle, color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  trophy: { icon: Trophy, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
} as Record<NotifType, { icon: typeof Bell; color: string; bg: string }>

function timeAgo(date: Date) {
  const diff = Date.now() - date.getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "à l'instant"
  if (mins < 60) return `il y a ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `il y a ${hrs}h`
  return `il y a ${Math.floor(hrs / 24)}j`
}

export default async function NotificationsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    user: {
      enrollments: {
        seriousnessScore?: { total?: number } | null
        moduleProgresses: {
          status: string
          deadline?: string | null
          completedAt?: string | null
          unlockedAt?: string | null
          lastScore?: number | null
          module: { title: string; code: string }
        }[]
      }[]
    }
  }

  const enrollment = data.user?.enrollments[0]
  const notifs = buildNotifications(
    enrollment?.moduleProgresses ?? [],
    enrollment?.seriousnessScore?.total ?? null
  )

  const unread = notifs.filter((n) => !n.read).length

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1 flex items-center gap-2">
            <Bell className="w-6 h-6" />
            Notifications
          </h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {unread > 0 ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est à jour"}
          </p>
        </div>
      </div>

      {notifs.length === 0 ? (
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
            const cfg = notifConfig[notif.type]
            return (
              <div
                key={notif.id}
                className="flex items-start gap-4 border rounded-2xl p-5 transition-all"
                style={{
                  background: notif.read ? "var(--surface)" : `${cfg.bg}`,
                  borderColor: notif.read ? "var(--border)" : cfg.color + "40",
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
                    {!notif.read && (
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ background: cfg.color }}
                      />
                    )}
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                    {notif.body}
                  </p>
                </div>
                <div className="text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                  {timeAgo(notif.date)}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
