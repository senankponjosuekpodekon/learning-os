"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { apiFetch } from "@/lib/api"
import { UpgradeBanner } from "@/components/upgrade-banner"
import { Loader2, ArrowRight, ArrowLeft, RefreshCw, Save, CheckCircle } from "lucide-react"

type Task = { id: string; label: string }
type Skill = { id: string; name: string; rationale: string }
type Path = { title: string; matchReason: string; skillsOverlap: string[]; gapSkills: string[] }

const inputStyle = {
  background: "var(--background)",
  border: "1px solid var(--border)",
  color: "var(--foreground)",
}

const STEPS = ["role", "tasks", "skills", "statement", "paths"] as const

export default function CareerStudioClient() {
  const t = useTranslations("career_studio")
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [quotaLimit, setQuotaLimit] = useState<number | null>(null)
  const [error, setError] = useState("")

  const [role, setRole] = useState("")
  const [industry, setIndustry] = useState("")
  const [tasks, setTasks] = useState<Task[]>([])
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set())
  const [skills, setSkills] = useState<Skill[]>([])
  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(new Set())
  const [interests, setInterests] = useState("")
  const [statement, setStatement] = useState("")
  const [statementHistory, setStatementHistory] = useState<string[]>([])
  const [paths, setPaths] = useState<Path[]>([])
  const [saved, setSaved] = useState(false)
  const [pathsSaved, setPathsSaved] = useState(false)

  async function post<T>(path: string, body: object): Promise<T | null> {
    const res = await apiFetch(`/api/career-studio${path}`, {
      method: "POST",
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (res.status === 429 && data.upgradeRequired) {
        setQuotaLimit(data.limit ?? 3)
        return null
      }
      setError(data.error ?? t("error"))
      return null
    }
    return data as T
  }

  async function loadTasks(e: React.FormEvent) {
    e.preventDefault()
    if (!role.trim()) return
    setLoading(true)
    setError("")
    try {
      const data = await post<{ tasks: Task[] }>("/tasks", { role: role.trim(), industry: industry.trim() || undefined })
      if (data) {
        setTasks(data.tasks)
        setSelectedTasks(new Set(data.tasks.slice(0, 4).map((t) => t.id)))
        setStep(1)
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadSkills() {
    const chosen = tasks.filter((t) => selectedTasks.has(t.id)).map((t) => t.label)
    if (chosen.length === 0) return
    setLoading(true)
    setError("")
    try {
      const data = await post<{ skills: Skill[] }>("/skills", { tasks: chosen, source: role })
      if (data) {
        setSkills(data.skills)
        setSelectedSkills(new Set(data.skills.map((s) => s.id)))
        setStep(2)
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadStatement(regenerate = false) {
    const chosen = skills.filter((s) => selectedSkills.has(s.id)).map((s) => s.name)
    if (chosen.length === 0) return
    setLoading(true)
    setError("")
    try {
      const data = await post<{ statement: string }>("/statement", {
        skills: chosen,
        experiences: [role],
        interests: interests.trim() ? interests.split(",").map((i) => i.trim()).filter(Boolean) : undefined,
      })
      if (data?.statement) {
        if (regenerate && statement) setStatementHistory([statement, ...statementHistory])
        setStatement(data.statement)
        if (!regenerate) setStep(3)
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadPaths() {
    const chosen = skills.filter((s) => selectedSkills.has(s.id)).map((s) => s.name)
    setLoading(true)
    setError("")
    try {
      const data = await post<{ paths: Path[] }>("/paths", {
        skills: chosen,
        interests: interests.trim() ? interests.split(",").map((i) => i.trim()).filter(Boolean) : undefined,
      })
      if (data) {
        setPaths(data.paths)
        setStep(4)
      }
    } finally {
      setLoading(false)
    }
  }

  async function saveStatement() {
    if (!statement) return
    const res = await apiFetch("/api/portfolio", {
      method: "POST",
      body: JSON.stringify({
        type: "IDENTITY_STATEMENT",
        title: `${t("statement_title")} — ${role}`,
        content: statement,
      }),
    })
    if (res.ok) setSaved(true)
  }

  // Sauvegarde les pistes de carrière comme artifact JOB_PLAN — réutilisable
  // comme livrable dans les modules non-code du parcours.
  async function savePaths() {
    if (paths.length === 0) return
    const content = paths
      .map((p) => `${p.title}\n${p.matchReason}\nForces : ${p.skillsOverlap.join(", ")}\nÀ développer : ${p.gapSkills.join(", ")}`)
      .join("\n\n")
    const res = await apiFetch("/api/portfolio", {
      method: "POST",
      body: JSON.stringify({
        type: "JOB_PLAN",
        title: `${t("steps.paths.title")} — ${role}`,
        content,
      }),
    })
    if (res.ok) setPathsSaved(true)
  }

  function toggle(set: Set<string>, id: string, setter: (s: Set<string>) => void) {
    const next = new Set(set)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setter(next)
  }

  const chipStyle = (active: boolean) => ({
    background: active ? "rgba(99,102,241,0.15)" : "var(--background)",
    border: `1px solid ${active ? "var(--primary)" : "var(--border)"}`,
    color: active ? "var(--primary)" : "var(--foreground-muted)",
  })

  return (
    <div>
      {/* Stepper */}
      <div className="flex gap-1 mb-6">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className="h-1.5 flex-1 rounded-full"
            style={{ background: i <= step ? "var(--primary)" : "var(--border)" }}
          />
        ))}
      </div>

      {error && <p className="text-sm mb-4" style={{ color: "var(--error)" }}>{error}</p>}
      {quotaLimit !== null && <div className="mb-4"><UpgradeBanner limit={quotaLimit} /></div>}

      {/* Étape 0 : rôle */}
      {step === 0 && (
        <form onSubmit={loadTasks} className="rounded-2xl p-5 space-y-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold">{t("steps.role.title")}</h2>
          <input
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={t("steps.role.placeholder")}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <input
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder={t("steps.role.industry_placeholder")}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <button
            type="submit"
            disabled={loading || !role.trim()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
            style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            {t("next")}
          </button>
        </form>
      )}

      {/* Étape 1 : tâches */}
      {step === 1 && (
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold">{t("steps.tasks.title")}</h2>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("steps.tasks.hint")}</p>
          <div className="flex flex-wrap gap-2">
            {tasks.map((task) => (
              <button
                key={task.id}
                onClick={() => toggle(selectedTasks, task.id, setSelectedTasks)}
                className="text-sm px-3 py-1.5 rounded-full transition-all"
                style={chipStyle(selectedTasks.has(task.id))}
              >
                {task.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setStep(0)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t("back")}
            </button>
            <button
              onClick={loadSkills}
              disabled={loading || selectedTasks.size === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {t("next")}
            </button>
          </div>
        </div>
      )}

      {/* Étape 2 : skills */}
      {step === 2 && (
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold">{t("steps.skills.title")}</h2>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("steps.skills.hint")}</p>
          <div className="space-y-2">
            {skills.map((skill) => {
              const active = selectedSkills.has(skill.id)
              return (
                <button
                  key={skill.id}
                  onClick={() => toggle(selectedSkills, skill.id, setSelectedSkills)}
                  className="w-full text-left rounded-lg p-3 transition-all"
                  style={chipStyle(active)}
                >
                  <span className="font-medium text-sm">{skill.name}</span>
                  <span className="block text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
                    {skill.rationale}
                  </span>
                </button>
              )
            })}
          </div>
          <input
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder={t("steps.skills.interests_placeholder")}
            className="w-full px-3 py-2 rounded-lg text-sm"
            style={inputStyle}
          />
          <div className="flex gap-2">
            <button
              onClick={() => setStep(1)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t("back")}
            </button>
            <button
              onClick={() => loadStatement(false)}
              disabled={loading || selectedSkills.size === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {t("next")}
            </button>
          </div>
        </div>
      )}

      {/* Étape 3 : statement */}
      {step === 3 && (
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
          <h2 className="font-semibold">{t("steps.statement.title")}</h2>
          <div className="rounded-lg p-4 text-sm leading-relaxed" style={{ background: "var(--background)" }}>
            {statement}
          </div>
          {statementHistory.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer" style={{ color: "var(--foreground-muted)" }}>
                {t("previous_versions", { count: statementHistory.length })}
              </summary>
              <div className="mt-2 space-y-2">
                {statementHistory.map((s, i) => (
                  <p key={i} className="rounded-lg p-3 text-xs" style={{ background: "var(--background)", color: "var(--foreground-muted)" }}>
                    {s}
                  </p>
                ))}
              </div>
            </details>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t("back")}
            </button>
            <button
              onClick={() => loadStatement(true)}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
            >
              <RefreshCw className="w-4 h-4" />
              {t("regenerate")}
            </button>
            <button
              onClick={saveStatement}
              disabled={saved}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: saved ? "var(--success)" : "var(--foreground)" }}
            >
              {saved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saved ? t("saved") : t("save_to_portfolio")}
            </button>
            <button
              onClick={loadPaths}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: "var(--primary)", color: "white", opacity: loading ? 0.6 : 1 }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              {t("next")}
            </button>
          </div>
        </div>
      )}

      {/* Étape 4 : pistes */}
      {step === 4 && (
        <div className="space-y-4">
          <h2 className="font-semibold">{t("steps.paths.title")}</h2>
          {paths.map((p, i) => (
            <div key={i} className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
              <h3 className="font-semibold mb-1">{p.title}</h3>
              <p className="text-sm mb-3" style={{ color: "var(--foreground-muted)" }}>{p.matchReason}</p>
              <div className="flex flex-wrap gap-2 mb-2">
                {p.skillsOverlap.map((s, j) => (
                  <span key={j} className="text-xs px-2 py-1 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "var(--success)" }}>
                    {s}
                  </span>
                ))}
              </div>
              {p.gapSkills.length > 0 && (
                <div className="flex flex-wrap gap-2 items-center">
                  <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("gaps")}</span>
                  {p.gapSkills.map((s, j) => (
                    <span key={j} className="text-xs px-2 py-1 rounded-full" style={{ background: "rgba(234,179,8,0.12)", color: "#eab308" }}>
                      {s}
                    </span>
                  ))}
                </div>
              )}
              {/* CTA reconversion : gap skills → catalogue de parcours */}
              {p.gapSkills.length > 0 && (
                <Link
                  href="/domains"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs font-medium px-3 py-1.5 rounded-lg transition-opacity hover:opacity-80"
                  style={{ background: "rgba(99,102,241,0.12)", color: "var(--primary)", border: "1px solid rgba(99,102,241,0.25)" }}
                >
                  {t("fill_gaps_cta")} <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setStep(3)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: "var(--foreground-muted)" }}
            >
              <ArrowLeft className="w-4 h-4" />
              {t("back")}
            </button>
            <button
              onClick={savePaths}
              disabled={pathsSaved}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm"
              style={{ border: "1px solid var(--border)", color: pathsSaved ? "var(--success)" : "var(--foreground)" }}
            >
              {pathsSaved ? <CheckCircle className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {pathsSaved ? t("saved") : t("save_to_portfolio")}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
