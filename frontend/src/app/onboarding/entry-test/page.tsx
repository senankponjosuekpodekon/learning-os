"use client"
import { apiFetch } from "@/lib/api"

import { useTranslations, useLocale } from "next-intl"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, ArrowLeft, Clock, CheckCircle2, Brain, Zap, Eye, Heart, Loader2 } from "lucide-react"

const SECTION_META: Record<string, { icon: typeof Brain; color: string; bg: string }> = {
  logic: { icon: Brain, color: "var(--primary)", bg: "rgba(99,102,241,0.1)" },
  problem: { icon: Zap, color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
  attention: { icon: Eye, color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
  motivation: { icon: Heart, color: "#EC4899", bg: "rgba(236,72,153,0.1)" },
}

type SectionShape = {
  id: string
  label: string
  color: string
  bg: string
  icon: typeof Brain
  questions: { q: string; opts: string[] }[]
}

type Answer = { sectionIdx: number; questionIdx: number; answerIdx: number }

export default function EntryTestPage() {
  const t = useTranslations("entry_test")
  const locale = useLocale()
  const router = useRouter()
  // Les questions viennent du serveur (réponses jamais exposées au client).
  const [sections, setSections] = useState<SectionShape[]>([])
  const [loadError, setLoadError] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    apiFetch(`/api/entry-test/questions?lang=${locale}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed")
        const data = (await res.json()) as { sections: { id: string; questions: { q: string; opts: string[] }[] }[] }
        if (cancelled) return
        setSections(data.sections.map((s) => ({
          id: s.id,
          label: t(`section_${s.id}`),
          questions: s.questions,
          ...SECTION_META[s.id],
        })))
        setIsLoading(false)
      })
      .catch(() => { if (!cancelled) { setLoadError(true); setIsLoading(false) } })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale])
  const [phase, setPhase] = useState<"intro" | "test" | "result">("intro")
  const [sectionIdx, setSectionIdx] = useState(0)
  const [questionIdx, setQuestionIdx] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [hasEnrollment, setHasEnrollment] = useState(false)

  const section = sections[sectionIdx]
  const question = section?.questions[questionIdx]
  const totalQuestions = sections.reduce((a, s) => a + s.questions.length, 0)
  const answeredCount = answers.length

  // Reprise après refresh : l'état du test survit dans sessionStorage.
  const STORAGE_KEY = "entry-test-progress"
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY)
      if (!saved) return
      const parsed = JSON.parse(saved) as { sectionIdx: number; questionIdx: number; answers: Answer[] }
      setSectionIdx(parsed.sectionIdx ?? 0)
      setQuestionIdx(parsed.questionIdx ?? 0)
      setAnswers(Array.isArray(parsed.answers) ? parsed.answers : [])
      if ((parsed.answers?.length ?? 0) > 0) setPhase("test")
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      if (phase === "test") {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ sectionIdx, questionIdx, answers }))
      } else if (phase === "result") {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch { /* ignore */ }
  }, [phase, sectionIdx, questionIdx, answers])

  const handleSelect = (idx: number) => setSelected(idx)

  const handleNext = () => {
    if (selected === null) return

    const newAnswers = [...answers, { sectionIdx, questionIdx, answerIdx: selected }]
    setAnswers(newAnswers)
    setSelected(null)

    const nextQ = questionIdx + 1
    if (nextQ < section.questions.length) {
      setQuestionIdx(nextQ)
    } else {
      const nextS = sectionIdx + 1
      if (nextS < sections.length) {
        setSectionIdx(nextS)
        setQuestionIdx(0)
      } else {
        submitTest(newAnswers)
      }
    }
  }

  const handlePrevious = () => {
    // Restaure la réponse précédente et la retire de la liste.
    const last = answers[answers.length - 1]
    setAnswers(answers.slice(0, -1))
    setSelected(last?.answerIdx ?? null)
    if (questionIdx > 0) setQuestionIdx(questionIdx - 1)
    else { setSectionIdx(sectionIdx - 1); setQuestionIdx(sections[sectionIdx - 1].questions.length - 1) }
  }

  // Le scoring est fait côté serveur : on n'envoie que les index de réponse.
  const submitTest = async (allAnswers: Answer[]) => {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const res = await apiFetch("/api/entry-test/submit", {
        method: "POST",
        body: JSON.stringify({ answers: allAnswers }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setSubmitError(data.error || t("save_error"))
      } else {
        setScores(data.scores ?? {})
        setHasEnrollment(!!data.hasEnrollment)
        setPhase("result")
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t("network_error"))
    } finally {
      setIsSubmitting(false)
    }
  }

  const getPlacement = () => {
    const avg = Object.values(scores).reduce((a, b) => a + b, 0) / Object.values(scores).length
    if (avg >= 80) return { level: "ADVANCED", label: t("placement_advanced"), desc: t("placement_advanced_desc"), color: "var(--success)" }
    if (avg >= 55) return { level: "INTERMEDIATE", label: t("placement_intermediate"), desc: t("placement_intermediate_desc"), color: "var(--warning)" }
    return { level: "BEGINNER", label: t("placement_beginner"), desc: t("placement_beginner_desc"), color: "var(--primary)" }
  }

  if (isLoading || loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
        {isLoading ? (
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--primary)" }} />
        ) : (
          <div className="text-center">
            <p className="text-sm mb-4" style={{ color: "var(--error)" }}>{t("load_error")}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white"
              style={{ background: "var(--primary)" }}
            >
              {t("retry")}
            </button>
          </div>
        )}
      </div>
    )
  }

  if (phase === "intro") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
        <div className="max-w-lg w-full">
          <div className="text-center mb-10">
            <div className="text-5xl mb-4">🎯</div>
            <h1 className="text-2xl font-bold mb-3">{t("title")}</h1>
            <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
              {t("intro")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-8">
            {sections.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 p-4 rounded-xl border"
                style={{ background: "var(--surface)", borderColor: "var(--border)" }}
              >
                <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: s.bg }}>
                  <s.icon className="w-4 h-4" style={{ color: s.color }} />
                </div>
                <div>
                  <div className="text-xs font-medium">{s.label}</div>
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("questions_count", { count: s.questions.length })}</div>
                </div>
              </div>
            ))}
          </div>

          <div
            className="flex items-start gap-2 text-xs rounded-xl px-4 py-3 mb-6"
            style={{ background: "rgba(99,102,241,0.08)", color: "var(--primary)" }}
          >
            <Clock className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            {t("time_note")}
          </div>

          <button
            onClick={() => setPhase("test")}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-semibold text-sm text-white"
            style={{ background: "var(--primary)" }}
          >
            {t("start")} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  if (phase === "result") {
    const placement = getPlacement()
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
        <div className="max-w-lg w-full">
          <div className="text-center mb-8">
            <CheckCircle2 className="w-14 h-14 mx-auto mb-4" style={{ color: "var(--success)" }} />
            <h1 className="text-2xl font-bold mb-2">{t("result_title")}</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("result_subtitle")}
            </p>
          </div>

          {/* Placement */}
          <div
            className="border rounded-2xl p-6 mb-6 text-center"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              {t("start_level")}
            </div>
            <div className="text-2xl font-bold mb-1" style={{ color: placement.color }}>{placement.label}</div>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{placement.desc}</p>
          </div>

          {submitError && (
            <div className="rounded-xl px-4 py-3 text-sm mb-6"
              style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
              {submitError}
            </div>
          )}

          {/* Scores par section */}
          <div className="border rounded-2xl p-6 mb-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            {sections.map((s) => {
              const score = scores[s.id] ?? 0
              return (
                <div key={s.id}>
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-2 text-sm">
                      <s.icon className="w-4 h-4" style={{ color: s.color }} />
                      <span>{s.label}</span>
                    </div>
                    <span className="text-sm font-bold" style={{ color: score >= 70 ? "var(--success)" : score >= 50 ? "var(--warning)" : "var(--error)" }}>
                      {score}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${score}%`, background: s.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <button
            onClick={() => router.push(hasEnrollment ? "/dashboard" : "/domains")}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-semibold text-sm text-white"
            style={{ background: "var(--primary)" }}
          >
            {t("access_track")} <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    )
  }

  // Phase test
  const progress = ((sectionIdx * 5 + questionIdx) / totalQuestions) * 100

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--background)" }}>
      {/* Header progress */}
      <div className="border-b sticky top-0 z-30" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="max-w-2xl mx-auto px-6 py-3 flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <section.icon className="w-4 h-4" style={{ color: section.color }} />
            <span style={{ color: "var(--foreground-muted)" }}>{section.label}</span>
          </div>
          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: section.color }} />
          </div>
          <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
            {answeredCount + 1}/{totalQuestions}
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-2xl w-full">
          {/* Section badge */}
          <div className="flex items-center gap-2 mb-6">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: section.bg }}>
              <section.icon className="w-4 h-4" style={{ color: section.color }} />
            </div>
            <span className="text-sm font-medium">{section.label}</span>
            <span className="text-xs ml-auto" style={{ color: "var(--foreground-muted)" }}>
              {t("question_counter", { current: questionIdx + 1, total: section.questions.length })}
            </span>
          </div>

          {/* Question */}
          <h2 className="text-lg font-semibold mb-6 leading-relaxed">{question.q}</h2>

          {/* Options */}
          <div className="space-y-3 mb-8">
            {question.opts.map((opt, i) => (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                className="w-full text-left px-5 py-4 rounded-xl border text-sm transition-all"
                style={{
                  background: selected === i ? section.bg : "var(--surface)",
                  borderColor: selected === i ? section.color : "var(--border)",
                  color: selected === i ? section.color : "var(--foreground)",
                }}
              >
                <span
                  className="inline-flex w-6 h-6 rounded-full items-center justify-center text-xs font-bold mr-3 flex-shrink-0"
                  style={{
                    background: selected === i ? section.color : "var(--surface-2)",
                    color: selected === i ? "white" : "var(--foreground-muted)",
                  }}
                >
                  {String.fromCharCode(65 + i)}
                </span>
                {opt}
              </button>
            ))}
          </div>

          {submitError && (
            <div className="rounded-xl px-4 py-3 text-sm mb-6"
              style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}>
              {submitError} — {t("retry_hint")}
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3">
            {(sectionIdx > 0 || questionIdx > 0 || answers.length > 0) && (
              <button
                onClick={handlePrevious}
                className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm border"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
              >
                <ArrowLeft className="w-4 h-4" /> {t("previous")}
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={selected === null || isSubmitting}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
              style={{ background: section.color }}
            >
              {sectionIdx === sections.length - 1 && questionIdx === section.questions.length - 1
                ? isSubmitting ? t("calculating") : t("view_results")
                : t("next")}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
