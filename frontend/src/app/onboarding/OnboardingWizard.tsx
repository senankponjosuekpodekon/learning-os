"use client"

import { apiFetch } from "@/lib/api"
import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { ArrowLeft, ArrowRight, Target, Brain, Clock, CheckCircle2 } from "lucide-react"

function getSteps(t: ReturnType<typeof useTranslations>) {
  return [
  {
    id: "goal",
    title: t("step_1_title"),
    description: t("step_1_desc"),
    questions: [
      {
        label: t("goal_question"),
        name: "goal",
        options: t.raw("goal_options") as string[],
      },
      {
        label: t("sector_question"),
        name: "sector",
        options: t.raw("sector_options") as string[],
      },
    ],
  },
  {
    id: "availability",
    title: t("step_2_title"),
    description: t("step_2_desc"),
    questions: [
      {
        label: t("hours_question"),
        name: "hoursPerWeek",
        options: t.raw("hours_options") as string[],
      },
      {
        label: t("schedule_question"),
        name: "schedule",
        options: t.raw("schedule_options") as string[],
      },
    ],
  },
  {
    id: "experience",
    title: t("step_3_title"),
    description: t("step_3_desc"),
    questions: [
      {
        label: t("level_question"),
        name: "level",
        options: t.raw("level_options") as string[],
      },
      {
        label: t("stack_question"),
        name: "stack",
        options: t.raw("stack_options") as string[],
      },
    ],
  }
]}

export default function OnboardingWizard() {
  const t = useTranslations("onboarding")
  const router = useRouter()
  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const steps = useMemo(() => getSteps(t), [t])
  const currentStep = steps[stepIndex]
  const progress = useMemo(() => Math.round(((stepIndex + 1) / steps.length) * 100), [stepIndex])

  const handleSelect = (name: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [name]: value }))
  }

  const canContinue = currentStep.questions.every((q) => answers[q.name])

  const goNext = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex(stepIndex + 1)
    }
  }

  const goPrev = () => {
    if (stepIndex > 0) {
      setStepIndex(stepIndex - 1)
    }
  }

  const finish = async () => {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      // Sauvegarde les réponses du wizard sur le profil (recommandation de track).
      const res = await apiFetch("/api/users/onboarding", {
        method: "POST",
        body: JSON.stringify(answers),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setSubmitError(data.error || t("save_error"))
        return
      }
      router.push("/onboarding/entry-test")
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t("save_error"))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.3em]" style={{ color: "var(--primary)" }}>
              {t("eyebrow")}
            </p>
            <h1 className="text-2xl font-bold">{t("title")}</h1>
          </div>
          <Link href="/" className="text-sm inline-flex items-center gap-2" style={{ color: "var(--foreground-muted)" }}>
            <ArrowLeft className="w-4 h-4" /> {t("back_to_site")}
          </Link>
        </div>

        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--foreground-muted)" }}>
            <span>{t("step", { current: stepIndex + 1, total: steps.length })}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden mt-2" style={{ background: "var(--surface-2)" }}>
            <div className="h-full rounded-full" style={{ width: `${progress}%`, background: "var(--primary)" }} />
          </div>
        </div>

        <div className="border rounded-3xl p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-3 mb-6">
            {stepIndex === 0 && <Target className="w-5 h-5" style={{ color: "var(--primary)" }} />}
            {stepIndex === 1 && <Clock className="w-5 h-5" style={{ color: "var(--primary)" }} />}
            {stepIndex === 2 && <Brain className="w-5 h-5" style={{ color: "var(--primary)" }} />}
            <div>
              <p className="text-xs uppercase tracking-wide" style={{ color: "var(--primary)" }}>
                {currentStep.title}
              </p>
              <h2 className="text-xl font-semibold">{currentStep.description}</h2>
            </div>
          </div>

          <div className="grid gap-5">
            {currentStep.questions.map((question) => (
              <div key={question.name}>
                <p className="text-sm font-medium mb-3" id={`q-${question.name}`}>{question.label}</p>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby={`q-${question.name}`}>
                  {question.options.map((option) => {
                    const active = answers[question.name] === option
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleSelect(question.name, option)}
                        className="border rounded-2xl px-4 py-3 text-left transition"
                        style={{
                          background: active ? "rgba(99,102,241,0.12)" : "var(--surface-2)",
                          borderColor: active ? "var(--primary)" : "transparent",
                          color: active ? "var(--primary)" : "var(--foreground)",
                        }}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          {submitError && (
            <div
              role="alert"
              className="mt-6 rounded-xl px-4 py-3 text-sm"
              style={{ background: "rgba(239,68,68,0.1)", color: "var(--error)", border: "1px solid rgba(239,68,68,0.2)" }}
            >
              {submitError}
            </div>
          )}

          <div className="flex items-center justify-between mt-8">
            <button
              type="button"
              onClick={goPrev}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ border: "1px solid var(--border)", color: "var(--foreground)", opacity: stepIndex === 0 ? 0.4 : 1 }}
            >
              <ArrowLeft className="w-4 h-4" /> {t("back")}
            </button>

            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!canContinue}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                style={{ background: "var(--primary)" }}
              >
                {t("continue")} <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                disabled={!canContinue || isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                style={{ background: "var(--primary)" }}
              >
                {isSubmitting ? t("preparing") : t("entry_test")}
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 border rounded-2xl p-5 flex items-center gap-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <CheckCircle2 className="w-10 h-10" style={{ color: "var(--success)" }} />
          <div>
            <h3 className="text-sm font-semibold">{t("next_title")}</h3>
            <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>
              {t("next_desc")}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
