"use client"
import { pollGenerationJob } from "@/lib/generation-job"
import { apiFetch } from "@/lib/api"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sparkles, Loader2, CheckCircle2, ChevronRight } from "lucide-react"

type Level = { id: string; name: string; order: number; track: { name: string; domain: { name: string } } }
type GeneratedModule = {
  id: string; code: string; title: string; description: string
  exercises: Array<{ title: string; difficulty: number; isDefi: boolean }>
  skills: Array<{ name: string }>
}

function getLevelOptions(t: ReturnType<typeof useTranslations>) {
  return [
    { value: "BEGINNER", label: t("level_beginner") },
    { value: "INTERMEDIATE", label: t("level_intermediate") },
    { value: "ADVANCED", label: t("level_advanced") },
  ]
}

const DURATION_OPTIONS = [1, 2, 3, 4, 5, 7]

const TOPIC_SUGGESTIONS = [
  "Introduction aux variables et types de données",
  "Les fonctions et la portée",
  "Gestion des erreurs et exceptions",
  "Programmation orientée objet",
  "API REST et consommation HTTP",
  "Tests unitaires et TDD",
  "CI/CD et déploiement",
  "Automatisation avec Python",
]

export default function GenerateModuleClient({ levels }: { levels: Level[] }) {
  const t = useTranslations("admin_module")
  const LEVEL_OPTIONS = getLevelOptions(t)
  const router = useRouter()

  const [form, setForm] = useState({
    levelId: levels[0]?.id ?? "",
    topic: "",
    level: "BEGINNER",
    durationDays: 3,
    provider: "auto" as "auto" | "ollama" | "openai",
  })

  const [status, setStatus] = useState<"idle" | "generating" | "done" | "error">("idle")
  const [result, setResult] = useState<{ module: GeneratedModule; source: string } | null>(null)
  const [error, setError] = useState("")

  const handleGenerate = async () => {
    if (!form.topic.trim() || !form.levelId) return
    setStatus("generating")
    setError("")
    setResult(null)

    try {
      const res = await apiFetch("/api/admin/modules/generate", {
        method: "POST",
        body: JSON.stringify({ ...form, provider: form.provider === "auto" ? undefined : form.provider }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? t("save_error"))
        setStatus("error")
      } else {
        const job = await pollGenerationJob(data.jobId)
        setResult(job.result as typeof result)
        setStatus("done")
      }
    } catch {
      setError(t("network_error"))
      setStatus("error")
    }
  }

  const inputStyle = {
    background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)"
  }

  return (
    <div className="space-y-5">
      {/* Formulaire */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>

        <div>
          <label className="block text-sm font-medium mb-2">{t("generate_level_label")}</label>
          <select
            value={form.levelId}
            onChange={(e) => setForm({ ...form, levelId: e.target.value })}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          >
            {levels.map((l) => (
              <option key={l.id} value={l.id}>
                {l.track.domain.name} › {l.track.name} › {l.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("generate_topic_label")}</label>
          <input
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            placeholder={t("generate_topic_placeholder")}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
          {/* Suggestions */}
          <div className="flex flex-wrap gap-1.5 mt-2">
            {TOPIC_SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setForm({ ...form, topic: s })}
                className="text-xs px-2.5 py-1 rounded-full border transition-all hover:opacity-80"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)", background: "var(--surface-2)" }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">{t("generate_difficulty_label")}</label>
            <div className="flex gap-2">
              {LEVEL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setForm({ ...form, level: opt.value })}
                  className="flex-1 py-2 rounded-xl text-xs border transition-all"
                  style={{
                    borderColor: form.level === opt.value ? "var(--primary)" : "var(--border)",
                    background: form.level === opt.value ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                    color: form.level === opt.value ? "var(--primary)" : "var(--foreground-muted)",
                    fontWeight: form.level === opt.value ? 600 : 400,
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">{t("generate_duration_label")}</label>
            <div className="flex gap-1.5">
              {DURATION_OPTIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setForm({ ...form, durationDays: d })}
                  className="flex-1 py-2 rounded-xl text-xs border transition-all"
                  style={{
                    borderColor: form.durationDays === d ? "var(--primary)" : "var(--border)",
                    background: form.durationDays === d ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                    color: form.durationDays === d ? "var(--primary)" : "var(--foreground-muted)",
                    fontWeight: form.durationDays === d ? 600 : 400,
                  }}
                >
                  {t("day_short", { d })}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Sélecteur provider */}
        <div>
          <label className="block text-sm font-medium mb-2">{t("generate_provider_label")}</label>
          <div className="flex gap-3">
            {([
              { value: "auto", label: t("provider_auto_label"), desc: t("provider_auto_desc") },
              { value: "ollama", label: t("provider_ollama_label"), desc: t("provider_ollama_desc") },
              { value: "openai", label: t("provider_openai_label"), desc: t("provider_openai_desc") },
            ] as const).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setForm({ ...form, provider: opt.value })}
                className="flex-1 text-left px-4 py-3 rounded-xl border transition-all"
                style={{
                  borderColor: form.provider === opt.value ? "var(--primary)" : "var(--border)",
                  background: form.provider === opt.value ? "rgba(99,102,241,0.1)" : "var(--surface-2)",
                }}
              >
                <div className="text-sm font-medium" style={{ color: form.provider === opt.value ? "var(--primary)" : "var(--foreground)" }}>
                  {opt.label}
                </div>
                <div className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>{opt.desc}</div>
              </button>
            ))}
          </div>
          {form.provider === "openai" && (
            <div className="text-xs mt-2 px-3 py-2 rounded-lg" style={{ background: "rgba(245,158,11,0.08)", color: "var(--warning)" }}>
              {t("openai_warning")}
            </div>
          )}
          {form.provider === "ollama" && (
            <div className="text-xs mt-2 px-3 py-2 rounded-lg" style={{ background: "rgba(99,102,241,0.06)", color: "var(--foreground-muted)" }}>
              {t("ollama_tip")}
            </div>
          )}
        </div>

        <button
          onClick={handleGenerate}
          disabled={status === "generating" || !form.topic.trim()}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50 transition-all"
          style={{ background: "var(--primary)" }}
        >
          {status === "generating" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("generate_button_generating")}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              {t("generate_button_idle")}
            </>
          )}
        </button>

        {status === "generating" && (
          <div className="text-xs text-center animate-pulse" style={{ color: "var(--foreground-muted)" }}>
            {t("generating_message")}
          </div>
        )}
      </div>

      {/* Erreur */}
      {status === "error" && (
        <div className="border rounded-2xl px-5 py-4 text-sm"
          style={{ background: "rgba(239,68,68,0.05)", borderColor: "rgba(239,68,68,0.2)", color: "var(--error)" }}>
          ⚠️ {error}
          <div className="text-xs mt-1" style={{ color: "var(--foreground-muted)" }}>
            {t("error_tip")}
          </div>
        </div>
      )}

      {/* Résultat */}
      {status === "done" && result && (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b flex items-center gap-2"
            style={{ borderColor: "var(--border)", background: "rgba(16,185,129,0.05)" }}>
            <CheckCircle2 className="w-4 h-4" style={{ color: "var(--success)" }} />
            <span className="text-sm font-semibold" style={{ color: "var(--success)" }}>{t("generated_success")}</span>
            <span className="text-xs ml-auto px-2 py-0.5 rounded-full"
              style={{
              background: result.source === "ollama" ? "rgba(99,102,241,0.1)" : result.source === "openai" ? "rgba(16,185,129,0.1)" : "var(--surface-2)",
              color: result.source === "ollama" ? "var(--primary)" : result.source === "openai" ? "var(--success)" : "var(--foreground-muted)",
            }}>
              {result.source === "ollama" ? t("via_ollama") : result.source === "openai" ? t("via_openai") : t("via_fallback")}
            </span>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <div className="text-xs font-mono mb-1" style={{ color: "var(--foreground-muted)" }}>{result.module.code}</div>
              <h3 className="font-bold text-lg">{result.module.title}</h3>
              <p className="text-sm mt-1 leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                {result.module.description}
              </p>
            </div>

            <div>
              <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
                {t("exercises_title")}
              </div>
              <div className="space-y-1.5">
                {result.module.exercises.map((ex, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span style={{ color: ex.isDefi ? "var(--warning)" : "var(--foreground-muted)" }}>
                      {"★".repeat(ex.difficulty)}{"☆".repeat(3 - ex.difficulty)}
                    </span>
                    <span>{ex.title}</span>
                    {ex.isDefi && <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(245,158,11,0.1)", color: "var(--warning)" }}>{t("defi")}</span>}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color: "var(--foreground-muted)" }}>
                {t("skills_title")}
              </div>
              <div className="flex flex-wrap gap-2">
                {result.module.skills.map((s, i) => (
                  <span key={i} className="text-xs px-2.5 py-1 rounded-full border"
                    style={{ borderColor: "rgba(99,102,241,0.3)", color: "var(--primary)", background: "rgba(99,102,241,0.08)" }}>
                    {s.name}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => { setStatus("idle"); setResult(null) }}
                className="px-4 py-2 rounded-xl text-sm border"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
              >
                {t("regenerate")}
              </button>
              <button
                onClick={() => router.push(`/admin/modules/${result.module.id}`)}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium text-white"
                style={{ background: "var(--primary)" }}
              >
                {t("edit_and_publish")} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
