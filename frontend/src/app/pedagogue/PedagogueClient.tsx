"use client"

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

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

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

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  OPEN: { label: "Ouvert", color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  IN_PROGRESS: { label: "En cours", color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  RESOLVED: { label: "Résolu", color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  CLOSED: { label: "Fermé", color: "var(--foreground-muted)", bg: "var(--surface-2)" },
}

function displayName(p: Person) {
  if (p.firstName) return `${p.firstName} ${p.lastName ?? p.name ?? ""}`.trim()
  return p.name ?? p.email ?? "—"
}

export default function PedagogueClient({ tickets, pendingReviews, strugglingLearners }: Props) {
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
      const res = await fetch(`${apiUrl}/api/pedagogue/tickets/${respondingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ response: responseText, status: responseStatus }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? "Erreur lors de l'envoi.")
      }
      setRespondingId(null)
      setResponseText("")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inconnue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
      <div className="max-w-5xl mx-auto">
        <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-4 h-4" /> Retour au dashboard
        </Link>
        <div className="mb-6">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <GraduationCap className="w-6 h-6" style={{ color: "var(--primary)" }} />
            Espace Pédagogue
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--foreground-muted)" }}>
            Support apprenants, reviews et suivi pédagogique.
          </p>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <LifeBuoy className="w-4 h-4" /> Tickets ouverts
            </div>
            <div className="text-3xl font-bold" style={{ color: openCount > 0 ? "var(--warning)" : "var(--success)" }}>{openCount}</div>
          </div>
          <Link href="/reviewer" className="border rounded-2xl p-5 transition-opacity hover:opacity-80" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <Calendar className="w-4 h-4" /> Reviews planifiées
            </div>
            <div className="text-3xl font-bold" style={{ color: "var(--primary)" }}>{pendingReviews}</div>
          </Link>
          <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              <AlertTriangle className="w-4 h-4" /> Apprenants en difficulté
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
              <AlertTriangle className="w-3.5 h-3.5" /> Score de sérieux &lt; 60
            </div>
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {strugglingLearners.map((l) => (
                <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    <User className="w-4 h-4 flex-shrink-0" style={{ color: "var(--foreground-muted)" }} />
                    <span className="truncate">{displayName(l.user)}</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                    <span>Sérieux : <strong style={{ color: "var(--error)" }}>{l.seriousnessScore?.total ?? "—"}</strong>/100</span>
                    <span>GPA : <strong>{l.gpa?.currentGpa?.toFixed(1) ?? "—"}</strong>/20</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tickets */}
        <div className="flex items-center justify-between gap-4 mb-4 flex-wrap">
          <h2 className="font-semibold flex items-center gap-2">
            <LifeBuoy className="w-4 h-4" style={{ color: "var(--primary)" }} />
            Tickets support
          </h2>
          <div className="flex gap-2">
            {([
              { id: "open", label: "Ouverts" },
              { id: "resolved", label: "Résolus" },
              { id: "all", label: "Tous" },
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
        </div>

        {error && (
          <div className="text-sm px-4 py-3 rounded-xl mb-4" style={{ background: "rgba(239,68,68,0.08)", color: "var(--error)" }}>
            {error}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <CheckCircle2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <div className="font-medium mb-1">Aucun ticket</div>
            <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Rien à traiter pour ce filtre.</div>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((t) => {
              const status = STATUS_CONFIG[t.status] ?? STATUS_CONFIG.OPEN
              const isResponding = respondingId === t.id
              return (
                <div key={t.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                    <div className="font-semibold text-sm min-w-0">
                      {t.subject}
                      {t.moduleCode && (
                        <span className="ml-2 text-xs font-mono px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                          {t.moduleCode}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1"
                        style={{ background: status.bg, color: status.color }}>
                        {t.status === "RESOLVED" || t.status === "CLOSED" ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {status.label}
                      </span>
                      <button
                        onClick={() => (isResponding ? setRespondingId(null) : openResponder(t))}
                        className="text-xs px-3 py-1.5 rounded-lg border font-medium"
                        style={{ borderColor: "var(--primary)", color: "var(--primary)" }}
                      >
                        {isResponding ? "Fermer" : t.response ? "Modifier la réponse" : "Répondre"}
                      </button>
                    </div>
                  </div>

                  <div className="text-xs mb-2 flex items-center gap-3 flex-wrap" style={{ color: "var(--foreground-muted)" }}>
                    <span className="flex items-center gap-1"><User className="w-3 h-3" /> {displayName(t.user)}</span>
                    <span>{new Date(t.createdAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}</span>
                  </div>

                  <p className="text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>{t.content}</p>
                  {t.question && (
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}><strong>Question :</strong> {t.question}</p>
                  )}
                  {t.alreadyTried && (
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}><strong>Déjà essayé :</strong> {t.alreadyTried}</p>
                  )}

                  {t.response && !isResponding && (
                    <div className="mt-3 p-3 rounded-xl text-sm whitespace-pre-line" style={{ background: "rgba(99,102,241,0.05)", color: "var(--foreground)" }}>
                      {t.response}
                    </div>
                  )}

                  {isResponding && (
                    <form onSubmit={handleRespond} className="mt-4 p-4 rounded-xl space-y-3" style={{ background: "var(--surface-2)" }}>
                      <textarea
                        required
                        rows={4}
                        value={responseText}
                        onChange={(e) => setResponseText(e.target.value)}
                        placeholder="Ta réponse à l'apprenant…"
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
                          <option value="RESOLVED">Marquer résolu</option>
                          <option value="IN_PROGRESS">Garder en cours</option>
                          <option value="CLOSED">Fermer</option>
                        </select>
                        <button
                          disabled={saving}
                          type="submit"
                          className="flex items-center gap-2 text-sm text-white px-4 py-2 rounded-lg font-medium disabled:opacity-60"
                          style={{ background: "var(--primary)" }}
                        >
                          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                          Envoyer la réponse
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
