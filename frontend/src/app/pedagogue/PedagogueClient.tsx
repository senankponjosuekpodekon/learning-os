"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations, useLocale } from "next-intl"
import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  LifeBuoy,
  Loader2,
  Send,
  User,
} from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { ErrorAlert } from "@/components/error-alert"

export type Person = {
  id: string
  name: string | null
  firstName: string | null
  lastName?: string | null
  email?: string | null
}

export type Ticket = {
  id: string
  subject: string
  content: string
  question: string | null
  alreadyTried: string | null
  moduleCode: string | null
  status: string
  response: string | null
  user: Person
  responder: Person | null
  createdAt: string
}

export type StrugglingLearner = {
  id: string
  user: Person
  seriousnessScore: { total: number } | null
  gpa: { currentGpa: number } | null
}

type Props = {
  tickets: Ticket[]
  pendingReviews: number
  strugglingLearners: StrugglingLearner[]
}

function getStatusConfig(t: ReturnType<typeof useTranslations>) {
  return {
    OPEN: { label: t("status_open"), color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    IN_PROGRESS: { label: t("status_in_progress"), color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    RESOLVED: { label: t("status_resolved"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    CLOSED: { label: t("status_closed"), color: "var(--foreground-muted)", bg: "var(--surface-2)" },
  } as Record<string, { label: string; color: string; bg: string }>
}

function displayName(p: Person) {
  if (p.firstName) return `${p.firstName} ${p.lastName ?? p.name ?? ""}`.trim()
  return p.name ?? p.email ?? "—"
}

export default function PedagogueClient({ tickets, pendingReviews, strugglingLearners }: Props) {
  const t = useTranslations("pedagogue")
  const locale = useLocale()
  const STATUS_CONFIG = getStatusConfig(t)
  const router = useRouter()
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open")
  const [respondingId, setRespondingId] = useState<string | null>(null)
  const [responseText, setResponseText] = useState("")
  const [responseStatus, setResponseStatus] = useState("RESOLVED")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openCount = useMemo(() => tickets.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS").length, [tickets])

  const filtered = useMemo(() => {
    if (filter === "all") return tickets
    if (filter === "resolved") return tickets.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED")
    return tickets.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS")
  }, [tickets, filter])

  const openResponder = (ticket: Ticket) => {
    setRespondingId(ticket.id)
    setResponseText(ticket.response ?? "")
    setResponseStatus("RESOLVED")
    setError(null)
  }

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!respondingId || !responseText.trim()) return
    setSaving(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/pedagogue/tickets/${respondingId}`, {
        method: "PATCH",
        body: JSON.stringify({ response: responseText, status: responseStatus }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? t("send_error"))
      }
      setRespondingId(null)
      setResponseText("")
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
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <GraduationCap className="w-6 h-6" style={{ color: "var(--primary)" }} />
            {t("title")}
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <LifeBuoy className="w-4 h-4" /> {t("open_tickets")}
            </div>
            <div className="text-3xl font-bold" style={{ color: openCount > 0 ? "var(--warning)" : "var(--success)" }}>{openCount}</div>
          </div>
          <Link href="/reviewer" className="border rounded-2xl p-5 transition-opacity hover:opacity-80" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <Calendar className="w-4 h-4" /> {t("scheduled_reviews")}
            </div>
            <div className="text-3xl font-bold" style={{ color: "var(--primary)" }}>{pendingReviews}</div>
          </Link>
          <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <AlertTriangle className="w-4 h-4" /> {t("struggling_learners")}
            </div>
            <div className="text-3xl font-bold" style={{ color: strugglingLearners.length > 0 ? "var(--error)" : "var(--success)" }}>
              {strugglingLearners.length}
            </div>
          </div>
        </div>

        {/* Apprenants en difficulté */}
        {strugglingLearners.length > 0 && (
          <div className="border rounded-2xl overflow-hidden mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="px-5 py-3 border-b text-xs font-semibold uppercase tracking-wider flex items-center gap-2"
              style={{ borderColor: "var(--border)", color: "var(--error)" }}>
              <AlertTriangle className="w-3.5 h-3.5" /> {t("seriousness_below")}
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {strugglingLearners.map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <User className="w-4 h-4 flex-shrink-0" style={{ color: "var(--foreground-muted)" }} />
                    <span className="truncate">{displayName(l.user)}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                    <span>{t("seriousness_colon")} <strong style={{ color: "var(--error)" }}>{l.seriousnessScore?.total ?? "—"}</strong>/100</span>
                    <span>{t("gpa_colon")} <strong>{l.gpa?.currentGpa?.toFixed(1) ?? "—"}</strong>/20</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <ErrorAlert message={error} className="mb-4" />}

        {filtered.length === 0 ? (
          <EmptyState
            title={t("empty_title")}
            description={t("empty_description")}
            icon={<CheckCircle2 className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((ticket) => {
              const status = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.OPEN
              const isResponding = respondingId === ticket.id
              return (
                <div key={ticket.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                    <div className="font-semibold text-sm min-w-0">
                      {ticket.subject}
                      {ticket.moduleCode && (
                        <span className="ml-2 text-xs font-mono px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                          {ticket.moduleCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1"
                        style={{ background: status.bg, color: status.color }}>
                        {ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {status.label}
                      </span>
                      <button
                        onClick={() => (isResponding ? setRespondingId(null) : openResponder(ticket))}
                        className="text-xs px-3 py-1.5 rounded-lg border font-medium"
                        style={{ borderColor: "var(--primary)", color: "var(--primary)" }}
                      >
                        {isResponding ? t("close") : ticket.response ? t("edit_response") : t("respond")}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs mb-2 flex items-center gap-3 flex-wrap" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><User className="w-3 h-3" /> {displayName(ticket.user)}</span>
                    <span>{new Date(ticket.createdAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}</span>
                  </div>

                  <p className="text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>{ticket.content}</p>
                  {ticket.question && (
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}><strong>{t("question_label")}</strong> {ticket.question}</p>
                  )}
                  {ticket.alreadyTried && (
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}><strong>{t("already_tried_label")}</strong> {ticket.alreadyTried}</p>
                  )}

                  {ticket.response && !isResponding && (
                    <div className="mt-3 p-3 rounded-xl text-sm whitespace-pre-line" style={{ background: "rgba(99,102,241,0.05)", color: "var(--foreground)" }}>
                      {ticket.response}
                    </div>
                  )}

                  {isResponding && (
                    <form onSubmit={handleRespond} className="mt-4 p-4 rounded-xl space-y-3" style={{ background: "var(--surface-2)" }}>
                      <textarea
                        required
                        rows={4}
                        value={responseText}
                        onChange={(e) => setResponseText(e.target.value)}
                        placeholder={t("response_placeholder")}
                        className="w-full rounded-lg px-3 py-2 text-sm outline-none border resize-none"
                        style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                      />
                      <div className="flex items-center gap-3 flex-wrap">
                        <select
                          value={responseStatus}
                          onChange={(e) => setResponseStatus(e.target.value)}
                          className="rounded-lg px-3 py-2 text-sm outline-none border"
                          style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground)" }}
                        >
                          <option value="RESOLVED">{t("mark_resolved")}</option>
                          <option value="IN_PROGRESS">{t("keep_open")}</option>
                          <option value="CLOSED">{t("close_ticket")}</option>
                        </select>
                        <button
                          disabled={saving}
                          type="submit"
                          className="flex items-center gap-2 text-sm text-white px-4 py-2 rounded-lg font-medium disabled:opacity-60"
                          style={{ background: "var(--primary)" }}
                        >
                          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                          {t("send_response")}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
