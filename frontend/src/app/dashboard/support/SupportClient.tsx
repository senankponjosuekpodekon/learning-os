"use client"
import { apiFetch } from "@/lib/api"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations, useLocale } from "next-intl"
import { LifeBuoy, Plus, X, Send, Loader2, CheckCircle2, Clock, ChevronDown, MessageSquare } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

type ModuleRef = { id: string; title: string; code: string }

export type Ticket = {
  id: string
  subject: string
  content: string
  question: string | null
  alreadyTried: string | null
  moduleCode: string | null
  status: string
  response: string | null
  responder: { id: string; name: string | null; firstName: string | null } | null
  createdAt: string
  respondedAt: string | null
}

type Props = {
  tickets: Ticket[]
  modules: ModuleRef[]
}

export default function SupportClient({ tickets, modules }: Props) {
  const t = useTranslations("support")
  const locale = useLocale()
  const router = useRouter()
  const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
    OPEN: { label: t("status_open"), color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    IN_PROGRESS: { label: t("status_in_progress"), color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    RESOLVED: { label: t("status_resolved"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    CLOSED: { label: t("status_closed"), color: "var(--foreground-muted)", bg: "var(--surface-2)" },
  }
  const [showForm, setShowForm] = useState(tickets.length === 0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    subject: "",
    content: "",
    question: "",
    alreadyTried: "",
    moduleId: "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.subject.trim() || !form.content.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const selectedModule = modules.find((m) => m.id === form.moduleId)
      const res = await apiFetch("/api/support", {
        method: "POST",
        body: JSON.stringify({
          subject: form.subject,
          content: form.content,
          question: form.question || undefined,
          alreadyTried: form.alreadyTried || undefined,
          moduleId: form.moduleId || undefined,
          moduleCode: selectedModule?.code,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? t("send_error"))
      }
      setForm({ subject: "", content: "", question: "", alreadyTried: "", moduleId: "" })
      setShowForm(false)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("unknown_error"))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <LifeBuoy className="w-6 h-6" style={{ color: "var(--primary)" }} />
            {t("title")}
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 text-sm text-white px-4 py-2.5 rounded-xl font-medium"
          style={{ background: "var(--primary)" }}
        >
          <Plus className="w-4 h-4" />
          {t("new_ticket")}
        </button>
      </div>

      {error && (
        <div className="text-sm px-4 py-3 rounded-xl mb-4" style={{ background: "rgba(239,68,68,0.08)", color: "var(--error)" }}>
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="border rounded-2xl p-6 mb-6 space-y-4"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("subject")}</label>
              <input
                required
                type="text"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder={t("subject_placeholder")}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("module")}</label>
              <select
                value={form.moduleId}
                onChange={(e) => setForm({ ...form, moduleId: e.target.value })}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
              >
                <option value="">{t("module_default")}</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>{m.code} — {m.title}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("problem")}</label>
            <textarea
              required
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder={t("problem_placeholder")}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border resize-none"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("question")}</label>
              <input
                type="text"
                value={form.question}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                placeholder={t("question_placeholder")}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("already_tried")}</label>
              <input
                type="text"
                value={form.alreadyTried}
                onChange={(e) => setForm({ ...form, alreadyTried: e.target.value })}
                placeholder={t("already_tried_placeholder")}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border"
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
              />
            </div>
          </div>
          <button
            disabled={submitting}
            type="submit"
            className="flex items-center gap-2 text-sm text-white px-4 py-2.5 rounded-xl font-medium disabled:opacity-60"
            style={{ background: "var(--primary)" }}
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {submitting ? t("sending") : t("send")}
          </button>
        </form>
      )}

      {tickets.length === 0 && !showForm ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <LifeBuoy className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium mb-1">{t("no_tickets")}</div>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("no_tickets_subtitle")}</div>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => {
            const status = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.OPEN
            return (
              <div key={ticket.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                  <div className="font-semibold text-sm">
                    {ticket.subject}
                    {ticket.moduleCode && (
                      <span className="ml-2 text-xs font-mono px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                        {ticket.moduleCode}
                      </span>
                    )}
                  </div>
                  <span className="text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1"
                    style={{ background: status.bg, color: status.color }}>
                    {ticket.status === "RESOLVED" || ticket.status === "CLOSED" ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    {status.label}
                  </span>
                </div>
                <p className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>{ticket.content}</p>
                {ticket.question && (
                  <p className="text-xs mb-1" style={{ color: "var(--foreground-muted)" }}>
                    <strong>{t("question_label")}</strong> {ticket.question}
                  </p>
                )}
                <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {t("created")} {new Date(ticket.createdAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}
                </div>

                {ticket.response && (
                  <div className="mt-3 p-4 rounded-xl" style={{ background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.15)" }}>
                    <div className="flex items-center gap-2 text-xs font-semibold mb-1.5" style={{ color: "var(--primary)" }}>
                      <MessageSquare className="w-3.5 h-3.5" />
                      {t("response_from")} {ticket.responder?.firstName ?? ticket.responder?.name ?? t("team")}
                      {ticket.respondedAt && (
                        <span className="font-normal" style={{ color: "var(--foreground-muted)" }}>
                          · {new Date(ticket.respondedAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}
                        </span>
                      )}
                    </div>
                    <p className="text-sm whitespace-pre-line" style={{ color: "var(--foreground)" }}>{ticket.response}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
