"use client"
import { apiFetch, apiUrl } from "@/lib/api"

import { useTranslations, useLocale } from "next-intl"
import { useState, useRef, useEffect } from "react"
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
  Send,
  Star,
  Copy,
  Check,
  Sparkles,
  Lock,
} from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { ErrorAlert } from "@/components/error-alert"

type Exercise = {
  id: string
  title: string
  description: string
  order: number
  difficulty: number
  isDefi: boolean
}

type Skill = { id: string; name: string }

type Submission = {
  id: string
  status: string
  score: number | null
  submittedAt: string
}

type ModuleProgress = {
  status: string
  score: number | null
  attempts: number
  deadline: string | null
}

type PromptEntry = { title?: string; prompt?: string }
type LessonSection = { heading?: string; body?: string; bullets?: string[] }
type ArtifactOption = { id: string; title: string; type: string }

type ModuleData = {
  id: string
  code: string
  title: string
  description: string
  level: string
  durationDays: number
  gpaWeight: number
  deliverableType: string
  promptLibrary: PromptEntry[] | null
  pdfContent: { sections?: LessonSection[] } | null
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

function getLevelLabel(t: ReturnType<typeof useTranslations>, level: string) {
  const map: Record<string, string> = {
    BEGINNER: t("level_beginner"),
    INTERMEDIATE: t("level_intermediate"),
    ADVANCED: t("level_advanced"),
  }
  return map[level] ?? level
}

function isSubmissionResult(value: unknown): value is SubmissionResult {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return (
    typeof v.score === "number" &&
    typeof v.passed === "boolean" &&
    typeof v.deadlineMissed === "boolean" &&
    typeof v.gpa === "number" &&
    typeof v.message === "string" &&
    Array.isArray(v.details) &&
    Array.isArray(v.scriptResults) &&
    (v.aiReview === null || typeof v.aiReview === "string")
  )
}

function getStatusConfig(t: ReturnType<typeof useTranslations>, status: string) {
  const config: Record<string, { label: string; color: string; bg: string }> = {
    LOCKED: { label: t("status_locked"), color: "var(--foreground-muted)", bg: "var(--surface-2)" },
    AVAILABLE: { label: t("status_available"), color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
    IN_PROGRESS: { label: t("status_in_progress"), color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
    COMPLETED: { label: t("status_completed"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    FAILED: { label: t("status_failed"), color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  }
  return config[status] ?? config.LOCKED
}

type CheckResult = { name: string; passed: boolean; feedback: string; points: number }
type ScriptResult = {
  name: string
  command: string
  passed: boolean
  output: string
  exitCode: number | null
  weight: number
  durationMs: number
}
type SubmissionResult = {
  score: number
  passed: boolean
  details: CheckResult[]
  scriptResults: ScriptResult[]
  aiReview: string | null
  deadlineMissed: boolean
  gpa: number
  message: string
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

export default function ModuleClient({ module, progress, submissions }: Props) {
  const t = useTranslations("module")
  const locale = useLocale()
  const router = useRouter()
  const isCode = module.deliverableType === "CODE"
  const [githubUrl, setGithubUrl] = useState("")
  const [content, setContent] = useState("")
  const [fileUrl, setFileUrl] = useState("")
  const [fileName, setFileName] = useState("")
  const [uploading, setUploading] = useState(false)
  const [artifactId, setArtifactId] = useState("")
  const [artifacts, setArtifacts] = useState<ArtifactOption[]>([])
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<SubmissionResult | null>(null)
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([])
  const esRef = useRef<EventSource | null>(null)

  const status = progress?.status ?? "LOCKED"
  const cfg = getStatusConfig(t, status)

  // Charge les artifacts du portfolio pour les livrables non-code.
  useEffect(() => {
    if (isCode) return
    apiFetch("/api/portfolio")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = d?.artifacts ?? d?.portfolio ?? []
        if (Array.isArray(list)) {
          setArtifacts(list.map((a: { id: string; title: string; type: string }) => ({ id: a.id, title: a.title, type: a.type })))
        }
      })
      .catch(() => {})
  }, [isCode])

  const uploadFile = async (file: File) => {
    setUploading(true)
    setError("")
    try {
      const form = new FormData()
      form.append("file", file)
      form.append("type", "other")
      const res = await apiFetch("/api/uploads", { method: "POST", body: form })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.url) throw new Error(data?.error ?? t("upload_error"))
      setFileUrl(data.url)
      setFileName(file.name)
    } catch (err) {
      setError(err instanceof Error ? err.message : t("upload_error"))
    } finally {
      setUploading(false)
    }
  }

  const copyPrompt = async (prompt: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiedIdx(idx)
      setTimeout(() => setCopiedIdx(null), 1500)
    } catch {
      // clipboard indisponible — pas bloquant
    }
  }

  const pushFeed = (label: string, tone: LiveFeedItem["tone"] = "muted") => {
    setLiveFeed((prev) => [...prev, { id: `${Date.now()}-${Math.random()}`, label, tone }])
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isCode && !githubUrl.trim()) {
      setError(t("github_required"))
      return
    }
    if (!isCode && !fileUrl && !content.trim() && !artifactId) {
      setError(t("deliverable_required"))
      return
    }
    setIsSubmitting(true)
    setError("")
    setResult(null)
    setLiveFeed([])

    const clientRequestId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`

    let completed = false
    let reconnectAttempts = 0
    const maxReconnects = 3

    const handleMessage = (msg: MessageEvent) => {
      try {
        const event = JSON.parse(msg.data) as {
          type: string
          name?: string
          message?: string
          passed?: boolean
          feedback?: string
          score?: number
          gpa?: number
          deadlineMissed?: boolean
          details?: unknown
          scriptResults?: unknown
          aiReview?: string | null
        }
        switch (event.type) {
          case "CONNECTED":
            pushFeed(t("grader_connection"), "info")
            break
          case "START":
            pushFeed(event.message ?? t("grader_started"), "info")
            break
          case "CHECK_START":
            pushFeed(`${t("grader_check")} : ${event.name}`, "info")
            break
          case "CHECK_RESULT":
            pushFeed(`${event.name} — ${event.passed ? "✓" : "✗"} ${event.feedback ?? ""}`, event.passed ? "success" : "error")
            break
          case "SCRIPT_START":
            pushFeed(`${t("grader_script")} : ${event.name}`, "info")
            break
          case "SCRIPT_RESULT":
            pushFeed(`${t("grader_script")} ${event.name} — ${event.passed ? "✓" : "✗"}`, event.passed ? "success" : "error")
            break
          case "AI_REVIEW":
            pushFeed(t("ai_review_loading"), "warning")
            break
          case "COMPLETE":
            completed = true
            pushFeed(`${t("grader_done")} — ${event.score}/20`, event.passed ? "success" : "error")
            if (isSubmissionResult(event)) {
              setResult(event)
            } else {
              setError(t("grader_result_incomplete"))
            }
            setIsSubmitting(false)
            router.refresh()
            esRef.current?.close()
            break
          case "ERROR":
            completed = true
            pushFeed(event.message ?? t("grader_error"), "error")
            setError(event.message ?? t("grader_error"))
            setIsSubmitting(false)
            esRef.current?.close()
            break
        }
      } catch {
        // ignore malformed events
      }
    }

    const connect = () => {
      const es = new EventSource(apiUrl(`/api/submissions/live?requestId=${clientRequestId}`), { withCredentials: true })
      esRef.current = es
      es.onmessage = handleMessage
      es.onerror = () => {
        es.close()
        if (completed) return
        if (reconnectAttempts >= maxReconnects) {
          setError(t("connection_lost"))
          setIsSubmitting(false)
          return
        }
        reconnectAttempts += 1
        pushFeed(`${t("reconnecting")} (${t("attempt")} ${reconnectAttempts}/${maxReconnects})`, "warning")
        setTimeout(connect, 1000 * reconnectAttempts)
      }
    }

    try {
      const res = await apiFetch("/api/submissions/create", {
        method: "POST",
        body: JSON.stringify({
          moduleId: module.id,
          githubUrl: isCode ? githubUrl : null,
          fileUrl: fileUrl || null,
          content: content || null,
          artifactId: artifactId || null,
          clientRequestId,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        throw new Error(data?.error ?? t("submit_error"))
      }
      const data = (await res.json()) as { success: boolean; requestId: string; status: string; message?: string }
      if (!data.success) {
        throw new Error(data.message ?? t("submit_error"))
      }
      // Connexion SSE après la création : le canal est enregistré côté serveur
      // (fail-closed), et le buffer de replay rejoue les événements déjà émis.
      connect()
      pushFeed(data.message ?? t("accepted"), "info")
      setGithubUrl("")
      setContent("")
      setFileUrl("")
      setFileName("")
      setArtifactId("")
    } catch (err) {
      if (esRef.current) esRef.current.close()
      setError(err instanceof Error ? err.message : t("unknown_error"))
      setIsSubmitting(false)
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <Link
        href="/dashboard/track"
        className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors hover:opacity-80"
        style={{ color: "var(--foreground-muted)" }}
      >
        <ChevronLeft className="w-4 h-4" />
        {t("back_to_track")}
      </Link>

      <div className="border rounded-2xl p-6 mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono px-2 py-0.5 rounded" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                {module.code}
              </span>
              <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                {getLevelLabel(t, module.level)}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
                {cfg.label}
              </span>
            </div>
            <h1 className="text-2xl font-bold mb-1">{module.title}</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {module.levelRef.track.name} · {module.levelRef.track.domain.name}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="text-xs mb-0.5" style={{ color: "var(--foreground-muted)" }}>{t("duration")}</div>
            <div className="text-lg font-bold">{module.durationDays}{t("days_short")}</div>
            {module.gpaWeight > 1 && (
              <div className="text-xs mt-1 flex items-center justify-end gap-0.5" style={{ color: "var(--warning)" }}>
                <Star className="w-3 h-3" /> {t("coefficient")} {module.gpaWeight}
              </div>
            )}
          </div>
        </div>

        <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--foreground-muted)" }}>
          {module.description}
        </p>

        {module.skills.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {module.skills.map((skill) => (
              <span key={skill.id} className="text-xs px-2.5 py-1 rounded-full border" style={{ borderColor: "rgba(99,102,241,0.3)", background: "rgba(99,102,241,0.08)", color: "var(--primary)" }}>
                {skill.name}
              </span>
            ))}
          </div>
        )}

        {progress?.deadline && (
          <div className="mt-4 flex items-center gap-1.5 text-xs" style={{ color: "var(--warning)" }}>
            <Clock className="w-3.5 h-3.5" />
            {t("deadline")} : {new Date(progress.deadline).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
          </div>
        )}
      </div>

      {/* Contenu de la leçon */}
      {module.pdfContent?.sections && module.pdfContent.sections.length > 0 && (
        <div className="border rounded-2xl overflow-hidden mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b flex items-center gap-2 text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
            <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
            {t("lesson")}
          </div>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {module.pdfContent.sections.map((s, i) => (
              <div key={i} className="px-5 py-4">
                {s.heading && <h3 className="text-sm font-semibold mb-1.5">{s.heading}</h3>}
                {s.body && <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>{s.body}</p>}
                {s.bullets && s.bullets.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {s.bullets.map((b, j) => (
                      <li key={j} className="text-sm flex items-start gap-2" style={{ color: "var(--foreground-muted)" }}>
                        <span style={{ color: "var(--primary)" }}>•</span> {b}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bibliothèque de prompts IA */}
      {module.promptLibrary && module.promptLibrary.length > 0 && (
        <div className="border rounded-2xl overflow-hidden mb-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b flex items-center gap-2 text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
            <Sparkles className="w-4 h-4" style={{ color: "var(--primary)" }} />
            {t("prompt_library")}
          </div>
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {module.promptLibrary.map((p, i) => (
              <div key={i} className="px-5 py-4">
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span className="text-sm font-medium">{p.title ?? `${t("prompt")} ${i + 1}`}</span>
                  {p.prompt && (
                    <button
                      type="button"
                      onClick={() => copyPrompt(p.prompt!, i)}
                      className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg transition-colors hover:opacity-80"
                      style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}
                    >
                      {copiedIdx === i ? <Check className="w-3.5 h-3.5" style={{ color: "var(--success)" }} /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedIdx === i ? t("copied") : t("copy")}
                    </button>
                  )}
                </div>
                {p.prompt && (
                  <pre className="text-xs whitespace-pre-wrap rounded-lg p-3" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>{p.prompt}</pre>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Exercices */}
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b flex items-center gap-2 text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
            <Dumbbell className="w-4 h-4" style={{ color: "var(--primary)" }} />
            {t("exercises")} ({module.exercises.length})
          </div>
          {module.exercises.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("exercises_empty")}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: "var(--border)" }}>
              {module.exercises.map((ex) => (
                <div key={ex.id} className="px-5 py-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "var(--surface-2)", color: "var(--foreground-muted)" }}>
                      {ex.order}
                    </span>
                    <span className="text-sm font-medium">{ex.title}</span>
                    {ex.isDefi && (
                      <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}>
                        {t("defi")}
                      </span>
                    )}
                  </div>
                  <p className="text-xs pl-8" style={{ color: "var(--foreground-muted)" }}>{ex.description}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Soumission */}
        <div className="space-y-6">
          {status === "LOCKED" ? (
            <div className="border rounded-2xl p-5 text-center" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <Lock className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--foreground-muted)" }} />
              <div className="text-sm font-semibold mb-1">{t("locked_title")}</div>
              <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("locked_desc")}</p>
            </div>
          ) : (
          <form onSubmit={submit} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 text-sm font-semibold mb-4">
              <Upload className="w-4 h-4" style={{ color: "var(--primary)" }} />
              {t("submit_work")}
            </div>

            {error && <ErrorAlert message={error} className="text-xs mb-3" />}

            {isCode ? (
              <>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("github_label")}</label>
                <input
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder={t("github_placeholder")}
                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
                  style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                />
              </>
            ) : (
              <>
                {/* Upload fichier */}
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("file_label")}</label>
                <div className="mb-3">
                  <label className="flex items-center justify-center gap-2 w-full rounded-xl px-3 py-2.5 text-sm border border-dashed cursor-pointer transition-colors hover:opacity-80" style={{ borderColor: "var(--border)", color: fileUrl ? "var(--success)" : "var(--foreground-muted)", background: "var(--surface-2)" }}>
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {fileUrl ? fileName : t("file_cta")}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.md,.zip"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f) }}
                    />
                  </label>
                </div>

                {/* Artifact du portfolio */}
                {artifacts.length > 0 && (
                  <>
                    <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>{t("artifact_label")}</label>
                    <select
                      value={artifactId}
                      onChange={(e) => setArtifactId(e.target.value)}
                      className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border mb-3"
                      style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
                    >
                      <option value="">{t("artifact_none")}</option>
                      {artifacts.map((a) => (
                        <option key={a.id} value={a.id}>{a.title} — {a.type}</option>
                      ))}
                    </select>
                  </>
                )}
              </>
            )}

            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--foreground-muted)" }}>
              {isCode ? t("notes_label") : t("content_label")}
            </label>
            <textarea
              rows={isCode ? 4 : 8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={isCode ? t("notes_placeholder") : t("content_placeholder")}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none border resize-none mb-4"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 text-sm text-white px-4 py-2.5 rounded-xl font-medium disabled:opacity-60"
              style={{ background: "var(--primary)" }}
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t("submit")}
            </button>
          </form>
          )}

          {/* Live feed correction */}
          {liveFeed.length > 0 && !result && (
            <div role="log" aria-live="polite" aria-label={t("running")} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center gap-2 text-sm font-semibold mb-4">
                <Loader2 className="w-4 h-4 animate-spin" style={{ color: "var(--primary)" }} aria-hidden />
                {t("running")}
              </div>
              <div className="space-y-2">
                {liveFeed.map((item) => {
                  const style = LIVE_TONE_STYLES[item.tone]
                  return (
                    <div key={item.id} className="text-xs px-3 py-2 rounded-lg" style={{ background: style.bg, color: style.color }}>
                      {item.label}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Résultat Moulinette */}
          {result && (
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: result.passed ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)" }}>
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold">{t("result_title")}</div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold" style={{ color: result.passed ? "var(--success)" : "var(--error)" }}>
                    {result.score.toFixed(1)}/20
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: result.passed ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)", color: result.passed ? "var(--success)" : "var(--error)" }}>
                    {result.passed ? t("passed") : t("failed")}
                  </span>
                </div>
              </div>
              <p className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{result.message}</p>

              {/* Checks */}
              <div className="space-y-2 mb-4">
                {result.details.map((check) => (
                  <div key={check.name} className="flex items-start gap-2 text-sm">
                    {check.passed ? (
                      <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "var(--success)" }} />
                    ) : (
                      <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "var(--error)" }} />
                    )}
                    <div>
                      <span className="font-medium">{check.name}</span>
                      <span className="ml-2 text-xs" style={{ color: "var(--foreground-muted)" }}>{check.feedback}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Scripts */}
              {result.scriptResults.length > 0 && (
                <div className="mb-4">
                  <div className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--foreground-muted)" }}>
                    {t("moulinette_scripts")}
                  </div>
                  <div className="space-y-2">
                    {result.scriptResults.map((s) => (
                      <div key={s.name} className="rounded-xl px-3 py-2" style={{ background: "var(--surface-2)" }}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">{s.name}</span>
                          <span style={{ color: s.passed ? "var(--success)" : "var(--error)" }}>
                            {s.passed ? "✓" : "✗"} {s.weight} {t("points")}
                          </span>
                        </div>
                        {s.output && (
                          <pre className="mt-1 text-xs whitespace-pre-wrap" style={{ color: "var(--foreground-muted)" }}>{s.output}</pre>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Review */}
              {result.aiReview && (
                <div className="rounded-xl p-4" style={{ background: "rgba(99,102,241,0.05)", border: "1px solid rgba(99,102,241,0.15)" }}>
                  <div className="text-xs font-semibold mb-1.5" style={{ color: "var(--primary)" }}>
                    {t("ai_review")}
                  </div>
                  <p className="text-sm whitespace-pre-line" style={{ color: "var(--foreground)" }}>{result.aiReview}</p>
                </div>
              )}
            </div>
          )}

          {/* Historique */}
          <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="px-5 py-4 border-b flex items-center gap-2 text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
              <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
              {t("submissions")}
            </div>
            {submissions.length === 0 ? (
              <EmptyState
                title={t("no_submissions_title")}
                description={t("no_submissions_description")}
                icon={<BookOpen className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
              />
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {submissions.map((s) => (
                  <div key={s.id} className="px-5 py-4 flex items-center justify-between gap-3">
                    <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                      {new Date(s.submittedAt).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" })}
                    </div>
                    <div className="flex items-center gap-2">
                      {s.score !== null && s.score !== undefined ? (
                        <span className="text-sm font-bold" style={{ color: s.score >= 10 ? "var(--success)" : "var(--error)" }}>
                          {s.score.toFixed(1)}/20
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
                          {t("in_correction")}
                        </span>
                      )}
                      {s.status === "PASSED" ? (
                        <CheckCircle2 className="w-4 h-4" style={{ color: "var(--success)" }} />
                      ) : s.status === "FAILED" ? (
                        <XCircle className="w-4 h-4" style={{ color: "var(--error)" }} />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
