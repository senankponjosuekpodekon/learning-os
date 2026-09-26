"use client"
import { apiFetch } from "@/lib/api"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Clock, Loader2, Sparkles, User, ChevronDown, ChevronUp } from "lucide-react"

export type TrackRequestDto = {
  id: string
  topic: string
  goal: string
  currentLevel: string | null
  background: string | null
  weeklyHours: number | null
  deadline: string | null
  context: string | null
  status: "PENDING" | "REVIEWING" | "GENERATED" | "PUBLISHED" | "REJECTED"
  adminNotes: string | null
  createdAt: string
  domain: { id: string; name: string } | null
  track: { id: string; name: string; slug: string; isPublished: boolean } | null
  user: { id: string; name: string | null; email: string; weeklyHours: number | null }
}

const STATUS_ORDER = ["PENDING", "REVIEWING", "GENERATED", "PUBLISHED", "REJECTED"] as const

export default function TrackRequestsClient({ initialRequests }: { initialRequests: TrackRequestDto[] }) {
  const t = useTranslations("admin_track_requests")
  const router = useRouter()
  const [requests, setRequests] = useState(initialRequests)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})

  const patch = async (id: string, body: Record<string, unknown>) => {
    setBusy(id)
    try {
      const res = await apiFetch(`/api/admin/track-requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (res.ok) {
        setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, ...data.request } : r)))
      }
    } finally {
      setBusy(null)
    }
  }

  const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
    PENDING: { label: t("status_pending"), color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    REVIEWING: { label: t("status_reviewing"), color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
    GENERATED: { label: t("status_generated"), color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    PUBLISHED: { label: t("status_published"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    REJECTED: { label: t("status_rejected"), color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  }

  const counts = STATUS_ORDER.map((s) => ({ s, n: requests.filter((r) => r.status === s).length }))

  const btnStyle = (primary = false) => ({
    background: primary ? "var(--primary)" : "var(--surface-2)",
    color: primary ? "white" : "var(--foreground)",
    borderColor: "var(--border)",
  })

  return (
    <div className="space-y-4">
      {/* Compteurs par statut */}
      <div className="flex gap-2 flex-wrap">
        {counts.map(({ s, n }) => (
          <span key={s} className="text-xs px-2.5 py-1 rounded-full font-medium"
            style={{ background: statusConfig[s].bg, color: statusConfig[s].color }}>
            {statusConfig[s].label} · {n}
          </span>
        ))}
      </div>

      {requests.length === 0 && (
        <div className="border rounded-2xl p-10 text-center text-sm" style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
          {t("empty")}
        </div>
      )}

      {requests.map((r) => {
        const sc = statusConfig[r.status]
        const open = expanded === r.id
        return (
          <div key={r.id} className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            {/* Header */}
            <button
              onClick={() => setExpanded(open ? null : r.id)}
              className="w-full px-5 py-4 flex items-center gap-3 text-left"
            >
              <span className="text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0" style={{ background: sc.bg, color: sc.color }}>
                {sc.label}
              </span>
              <span className="font-semibold text-sm truncate">{r.topic}</span>
              <span className="text-xs flex items-center gap-1 flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                <User className="w-3 h-3" /> {r.user.name ?? r.user.email}
              </span>
              <span className="text-xs ml-auto flex items-center gap-1 flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                <Clock className="w-3 h-3" /> {new Date(r.createdAt).toLocaleDateString()}
              </span>
              {open ? <ChevronUp className="w-4 h-4 flex-shrink-0" style={{ color: "var(--foreground-muted)" }} /> : <ChevronDown className="w-4 h-4 flex-shrink-0" style={{ color: "var(--foreground-muted)" }} />}
            </button>

            {open && (
              <div className="px-5 pb-5 border-t space-y-4" style={{ borderColor: "var(--border)" }}>
                {/* Brief complet */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 text-sm">
                  <div className="md:col-span-2">
                    <div className="text-xs font-medium uppercase tracking-wide mb-1" style={{ color: "var(--foreground-muted)" }}>{t("goal")}</div>
                    <p>{r.goal}</p>
                  </div>
                  {r.background && (
                    <div>
                      <div className="text-xs font-medium uppercase tracking-wide mb-1" style={{ color: "var(--foreground-muted)" }}>{t("background")}</div>
                      <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{r.background}</p>
                    </div>
                  )}
                  {r.context && (
                    <div>
                      <div className="text-xs font-medium uppercase tracking-wide mb-1" style={{ color: "var(--foreground-muted)" }}>{t("context")}</div>
                      <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{r.context}</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                    {r.currentLevel && <span>{t("level")} : {r.currentLevel}</span>}
                    {r.weeklyHours && <span>{t("hours")} : {r.weeklyHours}h/sem</span>}
                    {r.deadline && <span>{t("deadline")} : {r.deadline}</span>}
                    {r.domain && <span>{t("domain")} : {r.domain.name}</span>}
                    <span>{t("email")} : {r.user.email}</span>
                  </div>
                  {r.track && (
                    <div className="md:col-span-2 text-xs" style={{ color: "var(--foreground-muted)" }}>
                      {t("linked_track")} : <span className="font-medium" style={{ color: "var(--foreground)" }}>{r.track.name}</span>
                      {" "}({r.track.isPublished ? t("track_published") : t("track_unpublished")})
                    </div>
                  )}
                </div>

                {/* Notes admin */}
                <div>
                  <input
                    value={notes[r.id] ?? r.adminNotes ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                    onBlur={() => {
                      const v = notes[r.id]
                      if (v !== undefined && v !== (r.adminNotes ?? "")) patch(r.id, { adminNotes: v })
                    }}
                    placeholder={t("notes_placeholder")}
                    className="w-full px-3 py-2 rounded-xl text-xs outline-none border"
                    style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                  />
                </div>

                {/* Actions */}
                <div className="flex gap-2 flex-wrap">
                  {busy === r.id && <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--foreground-muted)" }} />}
                  {r.status === "PENDING" && (
                    <button onClick={() => patch(r.id, { status: "REVIEWING" })} disabled={busy === r.id}
                      className="px-3 py-2 rounded-xl text-xs font-medium border" style={btnStyle()}>
                      {t("action_review")}
                    </button>
                  )}
                  {(r.status === "PENDING" || r.status === "REVIEWING") && (
                    <>
                      <button onClick={() => router.push(`/admin/tracks/generate?fromRequest=${r.id}`)} disabled={busy === r.id}
                        className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5" style={btnStyle(true)}>
                        <Sparkles className="w-3.5 h-3.5" /> {t("action_generate")}
                      </button>
                      <button onClick={() => patch(r.id, { status: "REJECTED" })} disabled={busy === r.id}
                        className="px-3 py-2 rounded-xl text-xs font-medium border" style={{ ...btnStyle(), color: "var(--error)" }}>
                        {t("action_reject")}
                      </button>
                    </>
                  )}
                  {r.status === "GENERATED" && r.track && (
                    <button
                      onClick={() => patch(r.id, { status: "PUBLISHED" })}
                      disabled={busy === r.id || !r.track.isPublished}
                      title={!r.track.isPublished ? t("publish_track_first") : undefined}
                      className="px-3 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
                      style={btnStyle(true)}
                    >
                      {t("action_publish")}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
