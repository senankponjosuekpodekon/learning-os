"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { Building2, MapPin, KanbanSquare } from "lucide-react"
import type { Application } from "./page"

const STATUSES = ["PENDING", "REVIEWING", "ACCEPTED", "REJECTED", "WITHDRAWN"] as const

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#eab308",
  REVIEWING: "#6366f1",
  ACCEPTED: "var(--success)",
  REJECTED: "var(--error)",
  WITHDRAWN: "var(--foreground-muted)",
}

export default function ApplicationsClient({ initialKanban }: { initialKanban: Record<string, Application[]> }) {
  const t = useTranslations("applications")
  const [kanban, setKanban] = useState(initialKanban)
  const [moving, setMoving] = useState<string | null>(null)

  async function moveTo(app: Application, status: string) {
    if (app.status === status) return
    setMoving(app.id)
    try {
      const res = await apiFetch(`/api/offers/applications/${app.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      })
      if (!res.ok) return
      const updated = { ...app, status }
      setKanban((prev) => {
        const next = { ...prev }
        next[app.status] = (next[app.status] ?? []).filter((a) => a.id !== app.id)
        next[status] = [updated, ...(next[status] ?? [])]
        return next
      })
    } finally {
      setMoving(null)
    }
  }

  const total = Object.values(kanban).reduce((n, col) => n + col.length, 0)

  if (total === 0) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <KanbanSquare className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("empty")}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-5">
      {STATUSES.map((status) => {
        const items = kanban[status] ?? []
        return (
          <div key={status} className="rounded-2xl p-3" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <div className="flex items-center gap-2 mb-3 px-1">
              <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[status] }} />
              <h2 className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>
                {t(`statuses.${status}`)}
              </h2>
              <span className="ml-auto text-xs" style={{ color: "var(--foreground-muted)" }}>{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.map((app) => (
                <div
                  key={app.id}
                  className="rounded-lg p-3 text-sm"
                  style={{ background: "var(--background)", border: "1px solid var(--border)", opacity: moving === app.id ? 0.5 : 1 }}
                >
                  <p className="font-medium leading-snug">{app.jobOffer.title}</p>
                  <p className="text-xs mt-1 flex items-center gap-1" style={{ color: "var(--foreground-muted)" }}>
                    <Building2 className="w-3 h-3" />
                    {app.jobOffer.company.name}
                  </p>
                  {app.jobOffer.location && (
                    <p className="text-xs mt-0.5 flex items-center gap-1" style={{ color: "var(--foreground-muted)" }}>
                      <MapPin className="w-3 h-3" />
                      {app.jobOffer.location}
                    </p>
                  )}
                  <select
                    value={app.status}
                    onChange={(e) => moveTo(app, e.target.value)}
                    className="mt-2 w-full text-xs px-2 py-1 rounded"
                    style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{t(`statuses.${s}`)}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
