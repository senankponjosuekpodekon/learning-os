"use client"
import { apiFetch } from "@/lib/api"
import { useTranslations } from "next-intl"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Loader2, CheckCircle2, Clock, ChevronRight, Send } from "lucide-react"

type Domain = { id: string; name: string }

type TrackRequest = {
  id: string
  topic: string
  goal: string
  status: "PENDING" | "REVIEWING" | "GENERATED" | "PUBLISHED" | "REJECTED"
  createdAt: string
  domain: { name: string } | null
  track: { name: string; slug: string; isPublished: boolean } | null
}

const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const
const HOURS_OPTIONS = [3, 7, 15, 25] as const

export default function RequestTrackClient({ domains }: { domains: Domain[] }) {
  const t = useTranslations("request_track")
  const router = useRouter()

  const [form, setForm] = useState({
    topic: "",
    goal: "",
    currentLevel: "" as "" | (typeof LEVELS)[number],
    background: "",
    weeklyHours: 0,
    deadline: "",
    context: "",
    domainId: "",
  })
  const [status, setStatus] = useState<"idle" | "submitting" | "done" | "error">("idle")
  const [error, setError] = useState("")
  const [requests, setRequests] = useState<TrackRequest[]>([])

  useEffect(() => {
    apiFetch("/api/track-requests/mine")
      .then((r) => (r.status === 401 ? (router.push("/auth/login?callbackUrl=/request-track"), null) : r.json()))
      .then((d) => d && setRequests(d.requests ?? []))
      .catch(() => null)
  }, [router])

  const update = (field: keyof typeof form, value: string | number) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const canSubmit =
    form.topic.trim().length >= 5 && form.goal.trim().length >= 10 && status !== "submitting"

  const handleSubmit = async () => {
    if (!canSubmit) return
    setStatus("submitting")
    setError("")
    try {
      const res = await apiFetch("/api/track-requests", {
        method: "POST",
        body: JSON.stringify({
          topic: form.topic.trim(),
          goal: form.goal.trim(),
          currentLevel: form.currentLevel || undefined,
          background: form.background.trim() || undefined,
          weeklyHours: form.weeklyHours || undefined,
          deadline: form.deadline.trim() || undefined,
          context: form.context.trim() || undefined,
          domainId: form.domainId || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? t("error_generic"))
        setStatus("error")
      } else {
        setStatus("done")
        setRequests((prev) => [data.request, ...prev])
      }
    } catch {
      setError(t("error_generic"))
      setStatus("error")
    }
  }

  const inputStyle = {
    background: "var(--surface-2)",
    borderColor: "var(--border)",
    color: "var(--foreground)",
  }

  const statusConfig: Record<TrackRequest["status"], { label: string; color: string; bg: string }> = {
    PENDING: { label: t("status_pending"), color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    REVIEWING: { label: t("status_reviewing"), color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
    GENERATED: { label: t("status_generated"), color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    PUBLISHED: { label: t("status_published"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    REJECTED: { label: t("status_rejected"), color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  }

  if (status === "done") {
    return (
      <div className="border rounded-2xl p-8 text-center space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <CheckCircle2 className="w-10 h-10 mx-auto" style={{ color: "var(--success)" }} />
        <h2 className="text-lg font-bold">{t("success_title")}</h2>
        <p className="text-sm max-w-md mx-auto" style={{ color: "var(--foreground-muted)" }}>
          {t("success_message")}
        </p>
        <div className="flex gap-3 justify-center pt-2">
          <button
            onClick={() => { setStatus("idle"); setForm({ topic: "", goal: "", currentLevel: "", background: "", weeklyHours: 0, deadline: "", context: "", domainId: "" }) }}
            className="px-4 py-2 rounded-xl text-sm border"
            style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
          >
            {t("new_request")}
          </button>
          <Link href="/dashboard" className="px-4 py-2 rounded-xl text-sm font-medium text-white" style={{ background: "var(--primary)" }}>
            {t("back_dashboard")}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* ── Section 1 : le sujet ── */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--primary)" }}>
          {t("section_subject")}
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">{t("topic_label")} *</label>
          <input
            value={form.topic}
            onChange={(e) => update("topic", e.target.value)}
            placeholder={t("topic_placeholder")}
            maxLength={200}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
          <p className="text-xs mt-1.5" style={{ color: "var(--foreground-muted)" }}>{t("topic_hint")}</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">{t("goal_label")} *</label>
          <textarea
            value={form.goal}
            onChange={(e) => update("goal", e.target.value)}
            placeholder={t("goal_placeholder")}
            maxLength={500}
            rows={3}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border resize-none"
            style={inputStyle}
          />
          <p className="text-xs mt-1.5" style={{ color: "var(--foreground-muted)" }}>{t("goal_hint")}</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">{t("domain_label")}</label>
          <select
            value={form.domainId}
            onChange={(e) => update("domainId", e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          >
            <option value="">{t("domain_none")}</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Section 2 : ton niveau ── */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--primary)" }}>
          {t("section_level")}
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("level_label")}</label>
          <div className="grid grid-cols-3 gap-3">
            {LEVELS.map((lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => update("currentLevel", form.currentLevel === lv ? "" : lv)}
                className="px-3 py-3 rounded-xl border text-sm transition-all"
                style={{
                  borderColor: form.currentLevel === lv ? "var(--primary)" : "var(--border)",
                  background: form.currentLevel === lv ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                  color: form.currentLevel === lv ? "var(--primary)" : "var(--foreground)",
                  fontWeight: form.currentLevel === lv ? 600 : 400,
                }}
              >
                {t(`level_${lv}`)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">{t("background_label")}</label>
          <textarea
            value={form.background}
            onChange={(e) => update("background", e.target.value)}
            placeholder={t("background_placeholder")}
            maxLength={1000}
            rows={2}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border resize-none"
            style={inputStyle}
          />
          <p className="text-xs mt-1.5" style={{ color: "var(--foreground-muted)" }}>{t("background_hint")}</p>
        </div>
      </div>

      {/* ── Section 3 : tes contraintes ── */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--primary)" }}>
          {t("section_constraints")}
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("weekly_hours_label")}</label>
          <div className="grid grid-cols-4 gap-3">
            {HOURS_OPTIONS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => update("weeklyHours", form.weeklyHours === h ? 0 : h)}
                className="px-3 py-2.5 rounded-xl border text-sm transition-all"
                style={{
                  borderColor: form.weeklyHours === h ? "var(--primary)" : "var(--border)",
                  background: form.weeklyHours === h ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                  color: form.weeklyHours === h ? "var(--primary)" : "var(--foreground)",
                  fontWeight: form.weeklyHours === h ? 600 : 400,
                }}
              >
                {t(`hours_${h}`)}
              </button>
            ))}
          </div>
          <p className="text-xs mt-1.5" style={{ color: "var(--foreground-muted)" }}>{t("weekly_hours_hint")}</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">{t("deadline_label")}</label>
          <input
            value={form.deadline}
            onChange={(e) => update("deadline", e.target.value)}
            placeholder={t("deadline_placeholder")}
            maxLength={100}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>
      </div>

      {/* ── Section 4 : contexte libre ── */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div>
          <label className="block text-sm font-medium mb-1.5">{t("context_label")}</label>
          <textarea
            value={form.context}
            onChange={(e) => update("context", e.target.value)}
            placeholder={t("context_placeholder")}
            maxLength={2000}
            rows={3}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border resize-none"
            style={inputStyle}
          />
          <p className="text-xs mt-1.5" style={{ color: "var(--foreground-muted)" }}>{t("context_hint")}</p>
        </div>

        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50 transition-all"
          style={{ background: "var(--primary)" }}
        >
          {status === "submitting" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("submitting")}
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              {t("submit")}
            </>
          )}
        </button>

        {status === "error" && (
          <div className="text-sm text-center" style={{ color: "var(--error)" }}>{error}</div>
        )}
      </div>

      {/* ── Demandes précédentes ── */}
      {requests.length > 0 && (
        <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "var(--foreground-muted)" }}>
            {t("my_requests")}
          </div>
          <div className="space-y-3">
            {requests.map((r) => {
              const sc = statusConfig[r.status]
              return (
                <div key={r.id} className="flex items-center gap-3 text-sm">
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0" style={{ background: sc.bg, color: sc.color }}>
                    {sc.label}
                  </span>
                  <span className="font-medium truncate">{r.topic}</span>
                  <span className="text-xs ml-auto flex items-center gap-1 flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                    <Clock className="w-3 h-3" />
                    {new Date(r.createdAt).toLocaleDateString()}
                  </span>
                  {r.track?.isPublished && (
                    <Link href={`/track/${r.track.slug}`} className="text-xs font-semibold flex items-center gap-0.5 flex-shrink-0" style={{ color: "var(--primary)" }}>
                      {t("view_track")} <ChevronRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
