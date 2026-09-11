"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Target, Brain, Clock, CheckCircle2 } from "lucide-react"

const steps = [
  {
    id: "goal",
    title: "Tes objectifs",
    description: "Dis-nous pourquoi tu rejoins Learning OS pour personnaliser ton parcours.",
    questions: [
      {
        label: "Ton objectif principal",
        name: "goal",
        options: [
          "Changer totalement de métier",
          "Approfondir mon domaine",
          "Préparer un stage / alternance",
          "Lancer un projet personnel",
        ],
      },
      {
        label: "Vertical qui t'intéresse",
        name: "sector",
        options: ["Digital & Tech", "Industrie", "Énergie", "Santé", "Logistique"],
      },
    ],
  },
  {
    id: "availability",
    title: "Disponibilités",
    description: "Calibrons le rythme de travail et les deadlines 22h42.",
    questions: [
      {
        label: "Nombre d'heures par semaine",
        name: "hoursPerWeek",
        options: ["<10h", "10-20h", "20-30h", "30h et +"],
      },
      {
        label: "Créneaux préférés",
        name: "schedule",
        options: ["Matin", "Après-midi", "Soir", "Week-end"],
      },
    ],
  },
  {
    id: "experience",
    title: "Ton expérience",
    description: "Comprendre ton point de départ pour adapter le test d'entrée.",
    questions: [
      {
        label: "Ton niveau actuel",
        name: "level",
        options: ["Débutant complet", "Autodidacte", "Bootcamp", "Expérience pro"],
      },
      {
        label: "Technologies maîtrisées",
        name: "stack",
        options: ["HTML/CSS", "JavaScript", "Python", "SQL", "Aucune pour le moment"],
      },
    ],
  },
]

export default function OnboardingWizard() {
  const router = useRouter()
  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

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
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      router.push("/onboarding/entry-test")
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
              Onboarding Learning OS
            </p>
            <h1 className="text-2xl font-bold">Construisons ton parcours</h1>
          </div>
          <Link href="/" className="text-sm inline-flex items-center gap-2" style={{ color: "var(--foreground-muted)" }}>
            <ArrowLeft className="w-4 h-4" /> Retour site
          </Link>
        </div>

        <div className="mb-6">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--foreground-muted)" }}>
            <span>Étape {stepIndex + 1} / {steps.length}</span>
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
                <p className="text-sm font-medium mb-3">{question.label}</p>
                <div className="grid grid-cols-2 gap-3">
                  {question.options.map((option) => {
                    const active = answers[question.name] === option
                    return (
                      <button
                        key={option}
                        type="button"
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

          <div className="flex items-center justify-between mt-8">
            <button
              type="button"
              onClick={goPrev}
              disabled={stepIndex === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ border: "1px solid var(--border)", color: "var(--foreground)", opacity: stepIndex === 0 ? 0.4 : 1 }}
            >
              <ArrowLeft className="w-4 h-4" /> Retour
            </button>

            {stepIndex < steps.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                disabled={!canContinue}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                style={{ background: "var(--primary)" }}
              >
                Continuer <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                disabled={!canContinue || isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
                style={{ background: "var(--primary)" }}
              >
                {isSubmitting ? "Préparation..." : "Passer le test d'entrée"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-8 border rounded-2xl p-5 flex items-center gap-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <CheckCircle2 className="w-10 h-10" style={{ color: "var(--success)" }} />
          <div>
            <h3 className="text-sm font-semibold">Ce que tu obtiens ensuite</h3>
            <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>
              On t&apos;oriente vers le bon track, tu passes le test d&apos;entrée, et tu rejoins la promo digitale avec notifications en temps réel.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
