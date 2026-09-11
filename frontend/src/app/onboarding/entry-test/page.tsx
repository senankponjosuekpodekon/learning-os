"use client"
import { apiFetch } from "@/lib/api"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, ArrowLeft, Clock, CheckCircle2, Brain, Zap, Eye, Heart } from "lucide-react"

const SECTIONS = [
  {
    id: "logic",
    icon: Brain,
    label: "Raisonnement logique",
    color: "var(--primary)",
    bg: "rgba(99,102,241,0.1)",
    questions: [
      {
        q: "Si tous les A sont B, et tous les B sont C, alors :",
        opts: ["Tous les A sont C", "Tous les C sont A", "Certains C sont A", "Aucune de ces réponses"],
        answer: 0,
      },
      {
        q: "Quelle est la suite logique ? 2, 4, 8, 16, ___",
        opts: ["24", "32", "20", "18"],
        answer: 1,
      },
      {
        q: "Si CHIEN = 38, et CHAT = 35, alors VACHE = ?",
        opts: ["46", "50", "48", "44"],
        answer: 0,
      },
      {
        q: "Un train part à 8h et met 2h30. Il arrive à :",
        opts: ["10h", "10h15", "10h30", "11h"],
        answer: 2,
      },
      {
        q: "3 ouvriers font 3 pièces en 3 heures. Combien en font 6 ouvriers en 6 heures ?",
        opts: ["6", "9", "12", "18"],
        answer: 2,
      },
    ],
  },
  {
    id: "problem",
    icon: Zap,
    label: "Résolution de problèmes",
    color: "var(--warning)",
    bg: "rgba(245,158,11,0.1)",
    questions: [
      {
        q: "Tu as un projet urgent et un client mécontant. Que fais-tu en premier ?",
        opts: [
          "Finir le projet, le client peut attendre",
          "Contacter le client pour expliquer la situation",
          "Ignorer le client, ce n'est pas urgent",
          "Abandonner le projet",
        ],
        answer: 1,
      },
      {
        q: "Tu dois apprendre un concept complexe en 24h. Quelle stratégie ?",
        opts: [
          "Lire toute la documentation d'un coup",
          "Découper en petites parties et pratiquer chacune",
          "Regarder des vidéos en accéléré",
          "Demander à quelqu'un de tout expliquer",
        ],
        answer: 1,
      },
      {
        q: "Quelle est la meilleure façon de déboguer un programme ?",
        opts: [
          "Tout réécrire depuis le début",
          "Tester aléatoirement jusqu'à trouver",
          "Isoler chaque partie et tester méthodiquement",
          "Chercher la solution sur internet directement",
        ],
        answer: 2,
      },
      {
        q: "Face à un problème inconnu, tu dois :",
        opts: [
          "Paniquer et demander de l'aide immédiatement",
          "Décomposer le problème en sous-problèmes",
          "Abandonner et passer à autre chose",
          "Faire semblant de comprendre",
        ],
        answer: 1,
      },
      {
        q: "Quel est le meilleur outil de gestion du temps ?",
        opts: [
          "Mémoriser toutes les tâches",
          "Travailler sans pause",
          "Prioriser par urgence et importance",
          "Toujours commencer par les tâches faciles",
        ],
        answer: 2,
      },
    ],
  },
  {
    id: "attention",
    icon: Eye,
    label: "Attention aux détails",
    color: "var(--success)",
    bg: "rgba(16,185,129,0.1)",
    questions: [
      {
        q: "Combien de fois la lettre 'e' apparaît dans 'développement' ?",
        opts: ["3", "4", "5", "2"],
        answer: 1,
      },
      {
        q: "Trouve l'erreur : 'Le programme sest terminer sans erreuur'",
        opts: [
          "sest (manque apostrophe) + terminer (mauvaise forme) + erreuur (double u)",
          "Seulement 'sest'",
          "Seulement 'erreuur'",
          "Il n'y a pas d'erreur",
        ],
        answer: 0,
      },
      {
        q: "Quelle différence entre ces deux codes : `if(x=1)` et `if(x==1)` ?",
        opts: [
          "Aucune différence",
          "Le premier assigne x, le second compare x",
          "Le premier compare x, le second assigne x",
          "Les deux sont incorrects",
        ],
        answer: 1,
      },
      {
        q: "Dans la liste [1, 2, 3, 4, 5], quel est le 3ème élément ?",
        opts: ["2", "3", "4", "1"],
        answer: 1,
      },
      {
        q: "Repère la différence : 'apprentissage' vs 'aprentissage'",
        opts: [
          "Aucune différence",
          "Il manque un 'p' dans le second",
          "Il manque un 's' dans le second",
          "Il manque un 't' dans le second",
        ],
        answer: 1,
      },
    ],
  },
  {
    id: "motivation",
    icon: Heart,
    label: "Motivation & Engagement",
    color: "#EC4899",
    bg: "rgba(236,72,153,0.1)",
    questions: [
      {
        q: "Pourquoi souhaites-tu te reconvertir ?",
        opts: [
          "Uniquement pour gagner plus d'argent",
          "Pour trouver un métier plus épanouissant et durable",
          "Parce que mon employeur me l'impose",
          "Par curiosité passagère",
        ],
        answer: 1,
      },
      {
        q: "Combien d'heures par semaine es-tu prêt à consacrer à ta formation ?",
        opts: ["Moins de 5h", "5 à 10h", "10 à 20h", "Plus de 20h"],
        answer: -1, // libre — on note l'engagement
      },
      {
        q: "Face à un module difficile, tu vas :",
        opts: [
          "Abandonner et chercher quelque chose de plus simple",
          "Persévérer, revoir les bases et demander de l'aide",
          "Faire semblant de l'avoir compris",
          "Attendre que quelqu'un le fasse pour toi",
        ],
        answer: 1,
      },
      {
        q: "Quelle affirmation te correspond le mieux ?",
        opts: [
          "Je veux des résultats rapides sans effort",
          "Je suis prêt à travailler dur sur plusieurs mois",
          "Je n'aime pas les défis",
          "Je préfère qu'on me dise exactement quoi faire",
        ],
        answer: 1,
      },
      {
        q: "Comment gères-tu les critiques sur ton travail ?",
        opts: [
          "Je les prends mal et me décourage",
          "Je les ignore complètement",
          "Je les analyse pour m'améliorer",
          "Je me justifie systématiquement",
        ],
        answer: 2,
      },
    ],
  },
]

type Answer = { sectionIdx: number; questionIdx: number; answerIdx: number }

export default function EntryTestPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<"intro" | "test" | "result">("intro")
  const [sectionIdx, setSectionIdx] = useState(0)
  const [questionIdx, setQuestionIdx] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, number>>({})

  const section = SECTIONS[sectionIdx]
  const question = section?.questions[questionIdx]
  const totalQuestions = SECTIONS.reduce((a, s) => a + s.questions.length, 0)
  const answeredCount = answers.length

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
      if (nextS < SECTIONS.length) {
        setSectionIdx(nextS)
        setQuestionIdx(0)
      } else {
        computeScores(newAnswers)
      }
    }
  }

  const computeScores = (allAnswers: Answer[]) => {
    const result: Record<string, number> = {}
    for (const section of SECTIONS) {
      let correct = 0
      const sIdx = SECTIONS.indexOf(section)
      const sAnswers = allAnswers.filter((a) => a.sectionIdx === sIdx)
      for (const ans of sAnswers) {
        const expected = section.questions[ans.questionIdx].answer
        if (expected === -1 || ans.answerIdx === expected) correct++
      }
      result[section.id] = Math.round((correct / section.questions.length) * 100)
    }
    setScores(result)
    submitTest(result)
  }

  const submitTest = async (result: Record<string, number>) => {
    setIsSubmitting(true)
    setSubmitError(null)
    try {
      const res = await apiFetch("/api/entry-test/submit", {
        method: "POST",
        body: JSON.stringify(result),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setSubmitError(data.error || "Impossible d'enregistrer les résultats.")
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Erreur réseau")
    } finally {
      setIsSubmitting(false)
      setPhase("result")
    }
  }

  const getPlacement = () => {
    const avg = Object.values(scores).reduce((a, b) => a + b, 0) / Object.values(scores).length
    if (avg >= 80) return { level: "ADVANCED", label: "Avancé", desc: "Tu peux accéder directement aux modules intermédiaires.", color: "var(--success)" }
    if (avg >= 55) return { level: "INTERMEDIATE", label: "Intermédiaire", desc: "Tu démarres au niveau 2 de ton parcours.", color: "var(--warning)" }
    return { level: "BEGINNER", label: "Débutant", desc: "Tu commences depuis les fondamentaux — idéal pour construire des bases solides.", color: "var(--primary)" }
  }

  if (phase === "intro") {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--background)" }}>
        <div className="max-w-lg w-full">
          <div className="text-center mb-10">
            <div className="text-5xl mb-4">🎯</div>
            <h1 className="text-2xl font-bold mb-3">Test de positionnement</h1>
            <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
              Ce test de 20 questions (~15 min) évalue ton niveau de raisonnement, de résolution
              de problèmes, d&apos;attention et ta motivation. Il nous permet de t&apos;orienter vers le bon
              point de départ dans ton parcours.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-8">
            {SECTIONS.map((s) => (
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
                  <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{s.questions.length} questions</div>
                </div>
              </div>
            ))}
          </div>

          <div
            className="flex items-start gap-2 text-xs rounded-xl px-4 py-3 mb-6"
            style={{ background: "rgba(99,102,241,0.08)", color: "var(--primary)" }}
          >
            <Clock className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
            Environ 15 minutes · Pas de bonne ou mauvaise réponse pour la motivation · Résultats immédiats
          </div>

          <button
            onClick={() => setPhase("test")}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-semibold text-sm text-white"
            style={{ background: "var(--primary)" }}
          >
            Commencer le test <ArrowRight className="w-4 h-4" />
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
            <h1 className="text-2xl font-bold mb-2">Test terminé !</h1>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Voici ton profil d&apos;entrée dans Learning OS
            </p>
          </div>

          {/* Placement */}
          <div
            className="border rounded-2xl p-6 mb-6 text-center"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
              Niveau de départ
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
            {SECTIONS.map((s) => {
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
            onClick={() => router.push("/dashboard")}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-semibold text-sm text-white"
            style={{ background: "var(--primary)" }}
          >
            Accéder à mon parcours <ArrowRight className="w-4 h-4" />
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
              Question {questionIdx + 1}/{section.questions.length}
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

          {/* Navigation */}
          <div className="flex gap-3">
            {(sectionIdx > 0 || questionIdx > 0) && (
              <button
                onClick={() => {
                  setSelected(null)
                  if (questionIdx > 0) setQuestionIdx(questionIdx - 1)
                  else { setSectionIdx(sectionIdx - 1); setQuestionIdx(SECTIONS[sectionIdx - 1].questions.length - 1) }
                }}
                className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm border"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
              >
                <ArrowLeft className="w-4 h-4" /> Précédent
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={selected === null}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-40"
              style={{ background: section.color }}
            >
              {sectionIdx === SECTIONS.length - 1 && questionIdx === section.questions.length - 1
                ? isSubmitting ? "Calcul..." : "Voir mes résultats"
                : "Suivant"
              }
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
