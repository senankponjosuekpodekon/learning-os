"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { UpgradeBanner } from "@/components/upgrade-banner"
import { MessagesSquare, Loader2, Send, CheckCircle, XCircle, RotateCcw } from "lucide-react"

type Question = {
  id: string
  question: string
  category: string
  starHint: string
}

type ScoreResult = {
  score: number
  starCoverage: { situation: boolean; task: boolean; action: boolean; result: boolean }
  feedback: string
  improvedAnswer: string
}

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
}

const STAR_KEYS = ["situation", "task", "action", "result"] as const

export default function InterviewClient() {
  const t = useTranslations("interview")
  const [role, setRole] = useState("")
  const [company, setCompany] = useState("")
  const [questions, setQuestions] = useState<Question[]>([])
  const [current, setCurrent] = useState(0)
  const [answer, setAnswer] = useState("")
  const [loading, setLoading] = useState(false)
  const [scoring, setScoring] = useState(false)
  const [result, setResult] = useState<ScoreResult | null>(null)
  const [error, setError] = useState("")
  const [quotaLimit, setQuotaLimit] = useState<number | null>(null)

  async function startSession(e: React.FormEvent) {
    e.preventDefault()
    if (!role.trim()) return
    setLoading(true)
    setError("")
    try {
      const res = await apiFetch("/api/reviews/interview/questions", {
        method: "POST",
        body: JSON.stringify({ role: role.trim(), company: company.trim() || undefined, count: 5 }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (res.status === 429 && data.upgradeRequired) {
          setQuotaLimit(data.limit ?? 3)
          return
        }
        setError(data.error ?? t("error"))
        return
      }
      setQuestions(data.questions ?? [])
      setCurrent(0)
      setResult(null)
      setAnswer("")
    } finally {
      setLoading(false)
    }
  }

  async function submitAnswer() {
    if (!answer.trim() || !questions[current]) return
    setScoring(true)
    setError("")
    try {
      const res = await apiFetch("/api/reviews/interview/score", {
        method: "POST",
        body: JSON.stringify({
          role: role.trim(),
          question: questions[current].question,
          answer: answer.trim(),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? t("error"))
        return
      }
      setResult(data.result)
    } finally {
      setScoring(false)
    }
  }

  function nextQuestion() {
    setResult(null)
    setAnswer("")
    setCurrent((c) => c + 1)
  }

  function restart() {
    setQuestions([])
    setCurrent(0)
    setResult(null)
    setAnswer("")
  }

  // ── Setup ──
  if (questions.length === 0) {
    return (
      <form
        onSubmit={startSession}
        className="rounded-2xl p-5 space-y-4"
        style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
      >
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder={t("role_placeholder")}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder={t("company_placeholder")}
          className="w-full px-3 py-2 rounded-lg text-sm"
          style={inputStyle}
        />
        {error && <p className="text-sm" style={{ color: "var(--error)" }}>{error}</p>}
        {quotaLimit !== null && <UpgradeBanner limit={quotaLimit} />}
        <button
          type="submit"
          disabled={loading || !role.trim() || quotaLimit !== null}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
          style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessagesSquare className="w-4 h-4" />}
          {loading ? t("generating") : t("start")}
        </button>
      </form>
    )
  }

  // ── Session terminée ──
  if (current >= questions.length) {
    return (
      <div className="rounded-2xl p-8 text-center" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <CheckCircle className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--success)" }} />
        <h2 className="font-semibold mb-2">{t("done_title")}</h2>
        <p className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{t("done_description")}</p>
        <button
          onClick={restart}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium mx-auto"
          style={{ background: "var(--primary)", color: "white" }}
        >
          <RotateCcw className="w-4 h-4" />
          {t("restart")}
        </button>
      </div>
    )
  }

  const q = questions[current]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm" style={{ color: "var(--foreground-muted)" }}>
        <span>{t("progress", { current: current + 1, total: questions.length })}</span>
        <span
          className="text-xs px-2 py-0.5 rounded-full"
          style={{ background: "rgba(99,102,241,0.12)", color: "var(--primary)" }}
        >
          {t(`categories.${q.category}`)}
        </span>
      </div>

      <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
        <p className="font-medium mb-2">{q.question}</p>
        {q.starHint && (
          <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{q.starHint}</p>
        )}
      </div>

      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder={t("answer_placeholder")}
        rows={6}
        className="w-full px-3 py-2 rounded-lg text-sm"
        style={inputStyle}
        disabled={scoring || result !== null}
      />

      {error && <p className="text-sm" style={{ color: "var(--error)" }}>{error}</p>}

      {!result ? (
        <button
          onClick={submitAnswer}
          disabled={scoring || !answer.trim()}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
          style={{ background: "var(--primary)", color: "white", opacity: scoring ? 0.6 : 1 }}
        >
          {scoring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          {scoring ? t("scoring") : t("submit_answer")}
        </button>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">{t("feedback_title")}</h3>
              <span
                className="text-lg font-bold px-3 py-1 rounded-full"
                style={{
                  background: result.score >= 14 ? "rgba(34,197,94,0.15)" : result.score >= 10 ? "rgba(234,179,8,0.15)" : "rgba(239,68,68,0.15)",
                  color: result.score >= 14 ? "var(--success)" : result.score >= 10 ? "#eab308" : "var(--error)",
                }}
              >
                {result.score}/20
              </span>
            </div>

            <div className="flex gap-2 mb-3">
              {STAR_KEYS.map((k) => {
                const covered = result.starCoverage[k]
                return (
                  <span
                    key={k}
                    className="flex items-center gap-1 text-xs px-2 py-1 rounded-full"
                    style={{
                      background: covered ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
                      color: covered ? "var(--success)" : "var(--error)",
                    }}
                  >
                    {covered ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {t(`star.${k}`)}
                  </span>
                )
              })}
            </div>

            <p className="text-sm leading-relaxed mb-4">{result.feedback}</p>

            {result.improvedAnswer && (
              <details className="text-sm">
                <summary className="cursor-pointer font-medium" style={{ color: "var(--primary)" }}>
                  {t("improved_answer")}
                </summary>
                <p className="mt-2 whitespace-pre-wrap rounded-lg p-3" style={{ background: "var(--background)", color: "var(--foreground-muted)" }}>
                  {result.improvedAnswer}
                </p>
              </details>
            )}
          </div>

          <button
            onClick={nextQuestion}
            className="px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: "var(--primary)", color: "white" }}
          >
            {current + 1 < questions.length ? t("next_question") : t("finish")}
          </button>
        </div>
      )}
    </div>
  )
}
