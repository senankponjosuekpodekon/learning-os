"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations, useLocale } from "next-intl"
import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  Save,
  User,
  XCircle,
} from "lucide-react"

export type Person = {
  id: string
  name: string | null
  firstName: string | null
  lastName?: string | null
  email?: string | null
}

export type ModuleRef = { id: string; title: string; code: string }

export type Review = {
  id: string
  type: string
  status: string
  scheduledAt: string | null
  conductedAt: string | null
  duration: number | null
  score: number | null
  notes: string | null
  learner: Person
  reviewer: Person
  module: ModuleRef
}

type Props = {
  reviews: Review[]
  learners: Person[]
  modules: ModuleRef[]
  reviewerId: string
  isAdmin: boolean
}

function getStatusLabels(t: ReturnType<typeof useTranslations>) {
  return {
    SCHEDULED: { label: t("status_scheduled"), color: "var(--primary)" },
    COMPLETED: { label: t("status_completed"), color: "var(--success)" },
    CANCELLED: { label: t("status_cancelled"), color: "var(--foreground-muted)" },
    NO_SHOW: { label: t("status_no_show"), color: "var(--error)" },
    PENDING: { label: t("status_pending"), color: "var(--warning)" },
  } as Record<string, { label: string; color: string }>
}

function displayName(p: Person) {
  if (p.firstName) return `${p.firstName} ${p.lastName ?? p.name ?? ""}`.trim()
  return p.name ?? p.email ?? "—"
}

export default function ReviewerClient({ reviews, learners, modules, reviewerId, isAdmin }: Props) {
  const t = useTranslations("reviewer")
  const locale = useLocale()
  const STATUS_LABELS = getStatusLabels(t)
  const router = useRouter()
  const [filter, setFilter] = useState<"upcoming" | "done" | "all">("upcoming")
  const [showScheduler, setShowScheduler] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const [scheduleForm, setScheduleForm] = useState({ learnerId: "", moduleId: "", scheduledAt: "", notes: "" })
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null)
  const [evalForm, setEvalForm] = useState({ score: "", duration: "", notes: "", status: "COMPLETED" })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (filter === "all") return reviews
    if (filter === "done") return reviews.filter((r) => r.status === "COMPLETED")
    return reviews.filter((r) => r.status === "SCHEDULED" || r.status === "PENDING")
  }, [reviews, filter])

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!scheduleForm.learnerId || !scheduleForm.moduleId || !scheduleForm.scheduledAt) return
    setScheduling(true)
    setError(null)
    try {
      const res = await apiFetch("/api/reviewer/reviews", {
        method: "POST",
        body: JSON.stringify({
          learnerId: scheduleForm.learnerId,
          reviewerId,
          moduleId: scheduleForm.moduleId,
          type: "HUMAN_REVIEW",
          scheduledAt: scheduleForm.scheduledAt,
          notes: scheduleForm.notes || undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? t("schedule_error"))
      }
      setShowScheduler(false)
      setScheduleForm({ learnerId: "", moduleId: "", scheduledAt: "", notes: "" })
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("unknown_error"))
    } finally {
      setScheduling(false)
    }
  }

  const openEvaluation = (review: Review) => {
    setEvaluatingId(review.id)
    setEvalForm({
      score: review.score?.toString() ?? "",
      duration: review.duration?.toString() ?? "",
      notes: review.notes ?? "",
      status: review.status === "SCHEDULED" ? "COMPLETED" : review.status,
    })
    setError(null)
  }

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!evaluatingId) return
    setSaving(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/reviewer/reviews/${evaluatingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: evalForm.status,
          score: evalForm.score ? Number(evalForm.score) : undefined,
          duration: evalForm.duration ? Number(evalForm.duration) : undefined,
          notes: evalForm.notes || undefined,
          conductedAt: evalForm.status === "COMPLETED" ? new Date().toISOString() : undefined,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? t("save_error"))
      }
      setEvaluatingId(null)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("unknown_error"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
      <div className="max-w-5xl mx-auto">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-4 h-4" /> {t("back_to_dashboard")}
        </Link>
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardList className="w-6 h-6" style={{ color: "var(--primary)" }} />
              {t("title")}
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
              {isAdmin ? t("subtitle_all") : t("subtitle_mine")}
            </p>
          </div>
          <button
            onClick={() => setShowScheduler((v) => !v)}
            className="flex items-center gap-2 text-sm text-white px-4 py-2.5 rounded-xl font-medium"
            style={{ background: "var(--primary)" }}
          >
            <CalendarPlus className="w-4 h-4" />
            {t("schedule_review")}
          </button>
        </div>

        {error && (
          <div className="text-sm px-4 py-3 rounded-xl mb-4" style={{ background: "rgba(239,68,68,0.08)", color: "var(--error)" }}>
            {error}
          </div>
        )}

        {/* Formulaire de planification */}
        {showScheduler && (
          <form
            onSubmit={handleSchedule}
            className="border rounded-2xl p-6 mb-6 space-y-4"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <h2 className="font-semibold text-sm">{t("new_review_title")}</h2>
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("learner")}</label>
                <select
                  required
                  value={scheduleForm.learnerId}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, learnerId: e.target.value })}
                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                >
                  <option value="">{t("learner_placeholder")}</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>{displayName(l)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("module")}</label>
                <select
                  required
                  value={scheduleForm.moduleId}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, moduleId: e.target.value })}
                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                >
                  <option value="">{t("module_placeholder")}</option>
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.code} — {m.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("date_time")}</label>
                <input
                  required
                  type="datetime-local"
                  value={scheduleForm.scheduledAt}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, scheduledAt: e.target.value })}
                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("notes_optional")}</label>
              <input
                type="text"
                value={scheduleForm.notes}
                onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
                placeholder={t("notes_placeholder")}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <button
              disabled={scheduling}
              type="submit"
              className="flex items-center gap-2 text-sm text-white px-4 py-2.5 rounded-xl font-medium disabled:opacity-60"
              style={{ background: "var(--primary)" }}
            >
              {scheduling ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
              {scheduling ? t("scheduling") : t("schedule")}
            </button>
          </form>
        )}

        {/* Filtres */}
        <div className="flex gap-2 mb-4">
          {([
            { id: "upcoming", label: t("filter_upcoming") },
            { id: "done", label: t("filter_done") },
            { id: "all", label: t("filter_all") },
          ] as const).map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className="text-xs px-3 py-1.5 rounded-full border font-medium transition-colors"
              style={{
                borderColor: filter === f.id ? "var(--primary)" : "var(--border)",
                color: filter === f.id ? "var(--primary)" : "var(--foreground-muted)",
                background: filter === f.id ? "rgba(99,102,241,0.08)" : "transparent",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Liste des reviews */}
        {filtered.length === 0 ? (
          <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <div className="font-medium mb-1">{t("empty_title")}</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("empty_description")}
            </div>
          </div>
        ) : (
          <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {filtered.map((r) => {
                const statusInfo = STATUS_LABELS[r.status] ?? { label: r.status, color: "var(--foreground-muted)" }
                const isEvaluating = evaluatingId === r.id
                return (
                  <div key={r.id} className="px-5 py-4">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="min-w-0">
                        <div className="font-medium text-sm truncate">
                          {r.module.title}{" "}
                          <span className="text-xs font-mono" style={{ color: "var(--foreground-muted)" }}>{r.module.code}</span>
                        </div>
                        <div className="text-xs mt-1 flex items-center gap-3 flex-wrap" style={{ color: "var(--foreground-muted)" }}>
                          <span className="flex items-center gap-1"><User className="w-3 h-3" /> {displayName(r.learner)}</span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {r.scheduledAt
                              ? new Date(r.scheduledAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })
                              : t("not_scheduled")}
                          </span>
                          <span>{r.type === "AI_REVIEW" ? t("ai_review") : t("human_review")}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0">
                        {r.score !== null && (
                          <span className="text-sm font-bold" style={{ color: r.score >= 10 ? "var(--success)" : "var(--error)" }}>
                            {r.score.toFixed(1)}/20
                          </span>
                        )}
                        <span className="text-xs px-2.5 py-1 rounded-full border flex items-center gap-1"
                          style={{ borderColor: "var(--border)", color: statusInfo.color }}>
                          {r.status === "COMPLETED" ? <CheckCircle2 className="w-3 h-3" /> : r.status === "NO_SHOW" ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {statusInfo.label}
                        </span>
                        {r.type === "HUMAN_REVIEW" && (
                          <button
                            onClick={() => (isEvaluating ? setEvaluatingId(null) : openEvaluation(r))}
                            className="text-xs px-3 py-1.5 rounded-lg border font-medium"
                            style={{ borderColor: "var(--primary)", color: "var(--primary)" }}
                          >
                            {isEvaluating ? t("close") : r.status === "COMPLETED" ? t("edit") : t("evaluate")}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Panneau d'évaluation */}
                    {isEvaluating && (
                      <form onSubmit={handleEvaluate} className="mt-4 p-4 rounded-xl space-y-3" style={{ background: "var(--surface-2)" }}>
                        <div className="grid md:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("score_label")}</label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              step={0.5}
                              value={evalForm.score}
                              onChange={(e) => setEvalForm({ ...evalForm, score: e.target.value })}
                              className="w-full rounded-lg px-3 py-2 text-sm outline-none border"
                              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("duration_min")}</label>
                            <input
                              type="number"
                              min={0}
                              value={evalForm.duration}
                              onChange={(e) => setEvalForm({ ...evalForm, duration: e.target.value })}
                              className="w-full rounded-lg px-3 py-2 text-sm outline-none border"
                              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("status")}</label>
                            <select
                              value={evalForm.status}
                              onChange={(e) => setEvalForm({ ...evalForm, status: e.target.value })}
                              className="w-full rounded-lg px-3 py-2 text-sm outline-none border"
                              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                            >
                              <option value="COMPLETED">{t("status_completed")}</option>
                              <option value="SCHEDULED">{t("status_scheduled")}</option>
                              <option value="NO_SHOW">{t("status_no_show")}</option>
                              <option value="CANCELLED">{t("status_cancelled")}</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("eval_notes_label")}</label>
                          <textarea
                            rows={3}
                            value={evalForm.notes}
                            onChange={(e) => setEvalForm({ ...evalForm, notes: e.target.value })}
                            placeholder={t("eval_notes_placeholder")}
                            className="w-full rounded-lg px-3 py-2 text-sm outline-none border resize-none"
                            style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                          />
                        </div>
                        <button
                          disabled={saving}
                          type="submit"
                          className="flex items-center gap-2 text-sm text-white px-4 py-2 rounded-lg font-medium disabled:opacity-60"
                          style={{ background: "var(--primary)" }}
                        >
                          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          {saving ? t("saving") : t("save")}
                        </button>
                      </form>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
