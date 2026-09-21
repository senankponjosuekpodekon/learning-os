"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ChevronLeft,
  BookOpen,
  Dumbbell,
  Upload,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  Target,
  Lock,
  GitBranch,
  FileUp,
  MessageSquare,
} from "lucide-react"
import type { SubmissionLiveEvent } from "@/lib/submission-events"

type Exercise = {
  id: string
  title: string
  description: string
  order: number
  difficulty: number
  isDefi: boolean
}

type LiveFeedItem = {
  id: string
  label: string
  tone: "muted" | "info" | "success" | "warning" | "error"
}

const LIVE_TONE_STYLES: Record<LiveFeedItem["tone"], { bg: string; color: string }> = {
  muted: { bg: "var(--surface-2)", color: "var(--foreground-muted)" },
  info: { bg: "rgba(99,102,241,0.12)", color: "var(--primary)" },
  success: { bg: "rgba(16,185,129,0.14)", color: "var(--success)" },
  warning: { bg: "rgba(245,158,11,0.14)", color: "var(--warning)" },
  error: { bg: "rgba(239,68,68,0.14)", color: "var(--error)" },
}

type Skill = { id: string; name: string }

type Submission = {
  id: string
  status: string
  score: number | null
  feedback: unknown
  scriptResults: unknown
  submittedAt: string
}

type ModuleProgress = {
  status: string
  score: number | null
  attempts: number
  deadline: string | null
}

type ModuleData = {
  id: string
  code: string
  title: string
  description: string
  level: string
  durationDays: number
  gpaWeight: number
  pdfUrl: string | null
  exercises: Exercise[]
  skills: Skill[]
  levelRef: {
    name: string
    track: {
      name: string
      domain: { name: string; sector: string }
    }
  }
}

type Props = {
  module: ModuleData
  progress: ModuleProgress | null
  submissions: Submission[]
  userId: string
}

const tabs = [
  { id: "brief", label: "Brief", icon: BookOpen },
  { id: "exercises", label: "Exercices", icon: Dumbbell },
  { id: "submit", label: "Soumettre", icon: Upload },
  { id: "review", label: "Review", icon: MessageSquare },
]

const levelLabel: Record<string, string> = {
  BEGINNER: "Débutant",
  INTERMEDIATE: "Intermédiaire",
  ADVANCED: "Avancé",
}

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  LOCKED: { label: "Bloqué", color: "var(--foreground-muted)", bg: "var(--surface-2)" },
  AVAILABLE: { label: "Disponible", color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
  IN_PROGRESS: { label: "En cours", color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  COMPLETED: { label: "Validé", color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  FAILED: { label: "Échoué", color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
}

type ScriptResult = {
  name?: string
  passed?: boolean
  feedback?: string
  output?: string
  points?: number
  weight?: number
  durationMs?: number
}

type SubmissionResult = {
  success: boolean
  submissionId?: string
  requestId?: string
  message?: string
  score?: number
  passed?: boolean
  details?: ScriptResult[]
  scriptResults?: ScriptResult[]
  aiReview?: string | null
  deadlineMissed?: boolean
  error?: string
}

export default function ModuleClient({ module, progress, submissions, userId }: Props) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState("brief")
  const [submitMode, setSubmitMode] = useState<"github" | "file">("github")
  const [githubUrl, setGithubUrl] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionResult, setSubmissionResult] = useState<SubmissionResult | null>(null)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([])
  const [liveSource, setLiveSource] = useState<EventSource | null>(null)

  const status = progress?.status ?? "AVAILABLE"
  const statusInfo = statusConfig[status] ?? statusConfig.AVAILABLE

  const pushLiveItem = useCallback((item: LiveFeedItem) => {
    setLiveFeed((prev) => [...prev.slice(-7), item])
  }, [])

  const mapLivePayload = useCallback((payload: SubmissionLiveEvent): LiveFeedItem | null => {
    switch (payload.type) {
      case "CONNECTED":
        return { id: `${Date.now()}-connected`, label: "Canal temps réel connecté.", tone: "muted" }
      case "START":
        return { id: `${Date.now()}-start`, label: payload.message ?? "Correction démarrée", tone: "info" }
      case "CHECK_START":
        return { id: `${Date.now()}-${payload.name}-start`, label: `▶ ${payload.name}`, tone: "muted" }
      case "CHECK_RESULT":
        return {
          id: `${Date.now()}-${payload.name}-result`,
          label: `${payload.name} ${payload.passed ? "validé" : "bloqué"} · ${payload.feedback}`,
          tone: payload.passed ? "success" : "error",
        }
      case "SCRIPT_START":
        return { id: `${Date.now()}-${payload.name}-script-start`, label: `▶ Script ${payload.name}`, tone: "info" }
      case "SCRIPT_RESULT":
        return {
          id: `${Date.now()}-${payload.name}-script-result`,
          label: `${payload.name} ${payload.passed ? "✅" : "❌"}${payload.feedback ? ` · ${payload.feedback}` : ""}`,
          tone: payload.passed ? "success" : "error",
        }
      case "AI_REVIEW":
        return { id: `${Date.now()}-ai`, label: payload.message, tone: "info" }
      case "COMPLETE":
        return {
          id: `${Date.now()}-complete`,
          label: `Correction terminée — ${payload.score}/20 ${payload.passed ? "(validé)" : "(à retravailler)"}`,
          tone: payload.passed ? "success" : "warning",
        }
      case "ERROR":
        return { id: `${Date.now()}-error`, label: payload.message, tone: "error" }
      default:
        return null
    }
  }, [])

  const closeLiveStream = useCallback(() => {
    setLiveSource((current) => {
      current?.close()
      return null
    })
  }, [])

  const openLiveStream = useCallback(
    (requestId: string) => {
      closeLiveStream()
      setLiveFeed([])
      try {
        const source = new EventSource(`/api/submissions/live?requestId=${requestId}`)
        source.onmessage = (event) => {
          if (!event.data) return
          try {
            const payload = JSON.parse(event.data) as SubmissionLiveEvent
            const mapped = mapLivePayload(payload)
            if (mapped) pushLiveItem(mapped)
            if (payload.type === "COMPLETE" || payload.type === "ERROR") {
              source.close()
              setLiveSource(null)
            }
          } catch (e) {
            console.error("[LIVE_FEED_PARSE]", e)
          }
        }
        source.onerror = () => {
          pushLiveItem({ id: `${requestId}-disconnect`, label: "Connexion aux événements interrompue.", tone: "warning" })
          source.close()
          setLiveSource(null)
        }
        setLiveSource(source)
      } catch {
        pushLiveItem({ id: `${requestId}-noevent`, label: "Impossible d'ouvrir le flux temps réel.", tone: "warning" })
      }
    },
    [closeLiveStream, mapLivePayload, pushLiveItem]
  )

  useEffect(() => {
    return () => {
      liveSource?.close()
    }
  }, [liveSource])

  const newClientRequestId = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID()
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`
  }

  const startReview = async () => {
    setReviewLoading(true)
    try {
      const res = await fetch("/api/reviews/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moduleId: module.id }),
      })
      const data = await res.json()
      if (res.ok && data.review?.id) {
        router.push(`/dashboard/reviews/${data.review.id}`)
      }
    } catch {
      // ignore
    } finally {
      setReviewLoading(false)
    }
  }

  const handleSubmit = async () => {
    if (!githubUrl && submitMode === "github") return
    setIsSubmitting(true)
    setSubmissionResult(null)
    const requestId = newClientRequestId()
    openLiveStream(requestId)

    try {
      const res = await fetch("/api/submissions/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleId: module.id,
          userId,
          githubUrl: submitMode === "github" ? githubUrl : null,
          clientRequestId: requestId,
        }),
      })
      const data: SubmissionResult = await res.json()
      setSubmissionResult(data)
      if (!res.ok || !data.success) {
        closeLiveStream()
        pushLiveItem({
          id: `${requestId}-server-error`,
          label: data.error ?? "Soumission refusée par la Moulinette.",
          tone: "error",
        })
      }
    } catch {
      setSubmissionResult({ success: false, error: "Erreur réseau. Réessaie." })
      closeLiveStream()
      pushLiveItem({ id: `${requestId}-network`, label: "Erreur réseau pendant la correction.", tone: "error" })
    } finally {
      setIsSubmitting(false)
    }
  }

  const combinedResults = useMemo<ScriptResult[]>(() => {
    if (!submissionResult) return []
    return [...(submissionResult.details ?? []), ...(submissionResult.scriptResults ?? [])]
  }, [submissionResult])

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      {/* Header */}
      <div className="border-b sticky top-0 z-30 backdrop-blur-md" style={{ borderColor: "var(--border)", background: "rgba(15,15,26,0.9)" }}>
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-3 flex items-center gap-2 md:gap-4">
          <Link
            href="/dashboard"
            className="flex items-center gap-1 text-sm transition-colors hover:opacity-80 flex-shrink-0"
            style={{ color: "var(--foreground-muted)" }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>
          <span className="hidden sm:inline" style={{ color: "var(--border)" }}>/</span>
          <span className="hidden sm:inline text-sm truncate max-w-24" style={{ color: "var(--foreground-muted)" }}>
            {module.levelRef.track.domain.name}
          </span>
          <span className="hidden sm:inline" style={{ color: "var(--border)" }}>/</span>
          <span className="text-sm font-medium flex-shrink-0">{module.code}</span>

          <div className="ml-auto flex items-center gap-2">
            {progress?.deadline && (
              <div
                className="hidden sm:flex items-center gap-1.5 text-xs px-3 py-1 rounded-full"
                style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}
              >
                <Clock className="w-3 h-3" />
                {new Date(progress.deadline).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · 22h42
              </div>
            )}
            <div
              className="text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0"
              style={{ background: statusInfo.bg, color: statusInfo.color }}
            >
              {statusInfo.label}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-8">
        {/* Titre */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <span
              className="text-xs font-mono px-2 py-0.5 rounded"
              style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}
            >
              {module.code}
            </span>
            <span
              className="text-xs px-2 py-0.5 rounded-full"
              style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}
            >
              {levelLabel[module.level] ?? module.level}
            </span>
            <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
              · {module.durationDays} jour{module.durationDays > 1 ? "s" : ""} · Coef. {module.gpaWeight}
            </span>
          </div>
          <h1 className="text-2xl font-bold mb-2">{module.title}</h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            {module.description}
          </p>

          {/* Compétences */}
          {module.skills.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {module.skills.map((s) => (
                <span
                  key={s.id}
                  className="text-xs px-2.5 py-1 rounded-full border"
                  style={{ borderColor: "var(--border)", color: "var(--foreground-muted)", background: "var(--surface)" }}
                >
                  ✓ {s.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b overflow-x-auto" style={{ borderColor: "var(--border)" }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-2 px-3 md:px-4 py-3 text-sm font-medium border-b-2 transition-colors -mb-px flex-shrink-0 whitespace-nowrap"
              style={{
                borderColor: activeTab === tab.id ? "var(--primary)" : "transparent",
                color: activeTab === tab.id ? "var(--primary)" : "var(--foreground-muted)",
              }}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Onglet Brief */}
        {activeTab === "brief" && (
          <div className="space-y-6">
            {module.pdfUrl ? (
              <div
                className="border rounded-2xl overflow-hidden"
                style={{ borderColor: "var(--border)" }}
              >
                <div
                  className="px-5 py-4 border-b flex items-center justify-between"
                  style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                >
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
                    Sujet du module
                  </div>
                  <a
                    href={module.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs px-3 py-1.5 rounded-lg border transition-colors hover:opacity-80"
                    style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
                  >
                    Télécharger PDF
                  </a>
                </div>
                <iframe
                  src={module.pdfUrl}
                  className="w-full"
                  style={{ height: "70vh", background: "var(--surface)" }}
                  title="Sujet du module"
                />
              </div>
            ) : (
              <div
                className="border rounded-2xl p-12 text-center"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <BookOpen className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
                <div className="font-semibold mb-1">Sujet non disponible</div>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  Le PDF de ce module n&apos;a pas encore été publié par l&apos;équipe pédagogique.
                </p>
              </div>
            )}

            {/* Objectifs */}
            <div
              className="border rounded-2xl p-6"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Target className="w-4 h-4" style={{ color: "var(--primary)" }} />
                Compétences validées à l&apos;issue de ce module
              </h3>
              {module.skills.length > 0 ? (
                <ul className="space-y-2">
                  {module.skills.map((s) => (
                    <li key={s.id} className="flex items-center gap-2 text-sm">
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
                      {s.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  Compétences en cours de définition.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Onglet Exercices */}
        {activeTab === "exercises" && (
          <div className="space-y-4">
            {module.exercises.length === 0 ? (
              <div
                className="border rounded-2xl p-12 text-center"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <Dumbbell className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
                <div className="font-semibold mb-1">Aucun exercice disponible</div>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  Les exercices de ce module seront publiés prochainement.
                </p>
              </div>
            ) : (
              module.exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="border rounded-2xl p-6"
                  style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                >
                  <div className="flex items-start justify-between gap-4 mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                        style={{ background: ex.isDefi ? "rgba(245,158,11,0.15)" : "rgba(99,102,241,0.15)", color: ex.isDefi ? "var(--accent)" : "var(--primary)" }}
                      >
                        {ex.order}
                      </div>
                      <h3 className="font-semibold text-sm">{ex.title}</h3>
                      {ex.isDefi && (
                        <span
                          className="text-xs px-2 py-0.5 rounded-full font-medium"
                          style={{ background: "rgba(245,158,11,0.15)", color: "var(--accent)" }}
                        >
                          🏆 Défi
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div
                          key={i}
                          className="w-2 h-2 rounded-full"
                          style={{ background: i < ex.difficulty ? "var(--primary)" : "var(--surface-2)" }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                    {ex.description}
                  </p>
                  {ex.isDefi && (
                    <p className="text-xs mt-3 italic" style={{ color: "var(--foreground-muted)" }}>
                      Cet exercice est optionnel et ne bloque pas ta progression.
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Onglet Soumettre */}
        {activeTab === "submit" && (
          <div className="space-y-6">
            {status === "LOCKED" ? (
              <div
                className="border rounded-2xl p-12 text-center"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <Lock className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
                <div className="font-semibold mb-1">Module verrouillé</div>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                  Tu dois valider les modules précédents pour accéder à celui-ci.
                </p>
              </div>
            ) : (
              <>
                {/* Mode de soumission */}
                <div
                  className="border rounded-2xl p-6"
                  style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                >
                  <h3 className="font-semibold mb-4">Mode de soumission</h3>
                  <div className="grid grid-cols-2 gap-3 mb-6">
                    {[
                      { id: "github", icon: GitBranch, label: "Dépôt GitHub", desc: "Lien vers ton repo" },
                      { id: "file", icon: FileUp, label: "Fichier", desc: "Upload direct" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setSubmitMode(m.id as "github" | "file")}
                        className="flex items-start gap-3 p-4 rounded-xl border text-left transition-all"
                        style={{
                          background: submitMode === m.id ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                          borderColor: submitMode === m.id ? "var(--primary)" : "var(--border)",
                        }}
                      >
                        <m.icon className="w-5 h-5 mt-0.5 flex-shrink-0" style={{ color: submitMode === m.id ? "var(--primary)" : "var(--foreground-muted)" }} />
                        <div>
                          <div className="text-sm font-medium">{m.label}</div>
                          <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>{m.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Input GitHub */}
                  {submitMode === "github" && (
                    <div>
                      <label className="block text-sm font-medium mb-2">URL du dépôt GitHub</label>
                      <input
                        type="url"
                        value={githubUrl}
                        onChange={(e) => setGithubUrl(e.target.value)}
                        placeholder="https://github.com/tonpseudo/nom-du-projet"
                        className="w-full rounded-xl px-4 py-3 text-sm outline-none"
                        style={{
                          background: "var(--surface-2)",
                          border: "1px solid var(--border)",
                          color: "var(--foreground)",
                        }}
                        onFocus={(e) => (e.target.style.borderColor = "var(--primary)")}
                        onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
                      />
                      <p className="text-xs mt-2" style={{ color: "var(--foreground-muted)" }}>
                        Assure-toi que ton dépôt est <strong>public</strong> avant de soumettre.
                      </p>
                    </div>
                  )}

                  {/* Upload fichier */}
                  {submitMode === "file" && (
                    <div
                      className="border-2 border-dashed rounded-xl p-8 text-center"
                      style={{ borderColor: "var(--border)" }}
                    >
                      <FileUp className="w-8 h-8 mx-auto mb-2" style={{ color: "var(--foreground-muted)" }} />
                      <div className="text-sm font-medium mb-1">Glisse ton fichier ici</div>
                      <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                        ZIP, PDF ou tout format demandé dans le sujet · Max 10 MB
                      </div>
                      <div className="mt-4 text-xs px-3 py-1.5 inline-block rounded-lg border" style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                        Upload de fichiers disponible en Phase 2
                      </div>
                    </div>
                  )}
                </div>

                {/* Temps réel */}
                {liveFeed.length > 0 && (
                  <div
                    className="border rounded-2xl p-5"
                    style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                  >
                    <div className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--foreground-muted)" }}>
                      Feedback temps réel
                    </div>
                    <div className="space-y-2">
                      {liveFeed.map((item) => {
                        const tone = LIVE_TONE_STYLES[item.tone]
                        return (
                          <div
                            key={item.id}
                            className="text-xs px-3 py-2 rounded-xl flex items-center gap-2"
                            style={{ background: tone.bg, color: tone.color }}
                          >
                            <span className="w-2 h-2 rounded-full" style={{ background: tone.color }} />
                            <span>{item.label}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Résultat soumission */}
                {submissionResult && (
                  <div className="space-y-3">
                    {/* Header résultat */}
                    <div
                      className="border rounded-2xl p-5"
                      style={{
                        background: submissionResult.passed ? "rgba(16,185,129,0.05)" : "rgba(239,68,68,0.05)",
                        borderColor: submissionResult.passed ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)",
                      }}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {submissionResult.passed
                            ? <CheckCircle2 className="w-5 h-5" style={{ color: "var(--success)" }} />
                            : <XCircle className="w-5 h-5" style={{ color: "var(--error)" }} />
                          }
                          <span className="font-semibold text-sm">{submissionResult.message}</span>
                        </div>
                        {submissionResult.score !== undefined && (
                          <span className="text-2xl font-bold"
                            style={{ color: submissionResult.passed ? "var(--success)" : "var(--error)" }}>
                            {submissionResult.score}/20
                          </span>
                        )}
                      </div>

                      {submissionResult.error && (
                        <p className="text-sm" style={{ color: "var(--error)" }}>{submissionResult.error}</p>
                      )}

                      {/* Alerte deadline */}
                      {submissionResult.deadlineMissed && (
                        <div className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg mt-2"
                          style={{ background: "rgba(239,68,68,0.08)", color: "var(--error)" }}>
                          <Clock className="w-3.5 h-3.5 flex-shrink-0" />
                          Soumis après 22h42 — pénalité score de sérieux appliquée.
                        </div>
                      )}
                    </div>

                    {/* Checks + scripts Moulinette */}
                    {combinedResults.length > 0 && (
                      <div className="border rounded-2xl overflow-hidden"
                        style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                        <div className="px-5 py-3 border-b text-xs font-semibold uppercase tracking-wider"
                          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                          Résultats Moulinette
                        </div>
                        <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                          {combinedResults.map((sr, i) => (
                            <div key={`${sr.name ?? "check"}-${i}`} className="flex items-start gap-3 px-5 py-3">
                              {sr.passed
                                ? <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "var(--success)" }} />
                                : <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "var(--error)" }} />
                              }
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium">{sr.name ?? `Étape ${i + 1}`}</div>
                                {sr.feedback && (
                                  <div className="text-xs mt-0.5 whitespace-pre-line" style={{ color: "var(--foreground-muted)" }}>{sr.feedback}</div>
                                )}
                                {sr.output && (
                                  <pre className="text-xs mt-1 px-3 py-2 rounded-lg overflow-x-auto whitespace-pre-wrap"
                                    style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                                    {sr.output}
                                  </pre>
                                )}
                                {(sr.points !== undefined || sr.weight !== undefined || sr.durationMs !== undefined) && (
                                  <div className="text-[11px] mt-1" style={{ color: "var(--foreground-muted)" }}>
                                    {sr.points !== undefined && <span className="mr-2">Points : {sr.points}</span>}
                                    {sr.weight !== undefined && <span className="mr-2">Poids : {sr.weight}</span>}
                                    {sr.durationMs !== undefined && <span>Durée : {(sr.durationMs / 1000).toFixed(1)}s</span>}
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* IA Review */}
                    {submissionResult.aiReview && (
                      <div className="border rounded-2xl p-5"
                        style={{ background: "rgba(99,102,241,0.04)", borderColor: "rgba(99,102,241,0.2)" }}>
                        <div className="flex items-center gap-2 mb-2 text-xs font-semibold uppercase tracking-wider"
                          style={{ color: "var(--primary)" }}>
                          🤖 Review IA (Ollama)
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: "var(--foreground)" }}>
                          {submissionResult.aiReview}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Bouton soumettre */}
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || (submitMode === "github" && !githubUrl)}
                  className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-semibold text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                  style={{ background: "var(--primary)" }}
                >
                  {isSubmitting ? (
                    <><Loader2 className="w-4 h-4 animate-spin" />Correction en cours...</>
                  ) : (
                    <><Upload className="w-4 h-4" />Soumettre mon travail</>
                  )}
                </button>

                <div
                  className="flex items-start gap-2 text-xs rounded-xl px-4 py-3"
                  style={{ background: "rgba(245,158,11,0.08)", color: "var(--warning)" }}
                >
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  La deadline est fixée à <strong className="mx-1">22h42</strong> chaque soir.
                  Passé ce délai, une tentative manquée est comptée dans ton score de sérieux.
                </div>
              </>
            )}

            {/* Historique soumissions */}
            {submissions.length > 0 && (
              <div
                className="border rounded-2xl overflow-hidden"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div className="px-5 py-4 border-b text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
                  Historique des soumissions
                </div>
                <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                  {submissions.map((sub, i) => (
                    <div key={sub.id} className="flex items-center gap-4 px-5 py-3">
                      <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>#{i + 1}</div>
                      <div className="flex-1">
                        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                          {new Date(sub.submittedAt).toLocaleString("fr-FR")}
                        </div>
                      </div>
                      <div
                        className="text-xs px-2.5 py-1 rounded-full font-medium"
                        style={{
                          background:
                            sub.status === "PASSED" ? "rgba(16,185,129,0.1)"
                              : sub.status === "FAILED" ? "rgba(239,68,68,0.1)"
                              : "rgba(99,102,241,0.1)",
                          color:
                            sub.status === "PASSED" ? "var(--success)"
                              : sub.status === "FAILED" ? "var(--error)"
                              : "var(--primary)",
                        }}
                      >
                        {sub.status === "PASSED" ? "Validé"
                          : sub.status === "FAILED" ? "Échoué"
                          : sub.status === "CORRECTING" ? "En correction"
                          : "En attente"}
                      </div>
                      {sub.score !== null && (
                        <div
                          className="text-sm font-bold"
                          style={{ color: sub.score >= 10 ? "var(--success)" : "var(--error)" }}
                        >
                          {sub.score}/20
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Onglet Review */}
        {activeTab === "review" && (
          <div className="border rounded-2xl p-6 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <MessageSquare className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--primary)" }} />
            <h3 className="font-semibold mb-2">Review IA du module</h3>
            <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
              Une fois le module terminé, lance un review IA pour t&apos;entraîner à l&apos;oral et recevoir un feedback pédagogique.
            </p>
            <button
              onClick={startReview}
              disabled={reviewLoading}
              className="flex items-center justify-center gap-2 mx-auto px-6 py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
              style={{ background: "var(--primary)" }}
            >
              {reviewLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Génération...</> : "Lancer le review IA"}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
