"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sparkles, Loader2, CheckCircle2, ChevronRight } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Domain = { id: string; name: string }

type GeneratedTrack = {
  id: string
  name: string
  slug: string
  levels: Array<{
    id: string
    name: string
    modules: Array<{
      id: string
      code: string
      title: string
      exercises: Array<{ title: string; difficulty: number; isDefi: boolean }>
      skills: Array<{ name: string }>
    }>
  }>
}

const PROVIDERS = [
  { value: "ollama" as const, label: "🖥️ Ollama (local)", desc: "qwen2.5-coder · Gratuit · Privé" },
  { value: "openai" as const, label: "☁️ OpenAI", desc: "gpt-4o-mini · ~$0.0005/module" },
]

export default function GenerateTrackClient({ domains }: { domains: Domain[] }) {
  const router = useRouter()

  const [form, setForm] = useState({
    domainId: domains[0]?.id ?? "",
    name: "",
    slug: "",
    targetJob: "",
    description: "",
    levelCount: 3,
    modulesPerLevel: 4,
    durationDays: 3,
    provider: "ollama" as "ollama" | "openai",
  })

  const [status, setStatus] = useState<"idle" | "generating" | "done" | "error">("idle")
  const [result, setResult] = useState<{ track: GeneratedTrack; source: string } | null>(null)
  const [error, setError] = useState("")

  const updateField = (field: keyof typeof form, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === "name" && typeof value === "string") {
        next.slug = value.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
      }
      return next
    })
  }

  const handleGenerate = async () => {
    if (!form.domainId || !form.name.trim() || !form.targetJob.trim()) return
    setStatus("generating")
    setError("")
    setResult(null)

    try {
      const res = await fetch(`${apiUrl}/api/admin/tracks/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Erreur serveur.")
        setStatus("error")
      } else {
        setResult(data)
        setStatus("done")
      }
    } catch {
      setError("Erreur réseau. Ollama est-il démarré ?")
      setStatus("error")
    }
  }

  const inputStyle = {
    background: "var(--surface-2)",
    borderColor: "var(--border)",
    color: "var(--foreground)",
  }

  const totalModules = form.levelCount * form.modulesPerLevel
  const estimatedMonths = Math.ceil((totalModules * form.durationDays) / 30)

  return (
    <div className="space-y-5">
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div>
          <label className="block text-sm font-medium mb-2">Domaine *</label>
          <select
            value={form.domainId}
            onChange={(e) => updateField("domainId", e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          >
            {domains.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Nom du parcours *</label>
          <input
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder="Ex : Développeur Full-Stack JavaScript"
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Slug *</label>
          <input
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Métier visé *</label>
          <input
            value={form.targetJob}
            onChange={(e) => updateField("targetJob", e.target.value)}
            placeholder="Ex : Développeur web full-stack"
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Description / contexte</label>
          <textarea
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Objectifs, public cible, pré-requis..."
            rows={3}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">Niveaux</label>
            <input
              type="number"
              min={1}
              max={6}
              value={form.levelCount}
              onChange={(e) => updateField("levelCount", Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Modules/niveau</label>
            <input
              type="number"
              min={1}
              max={8}
              value={form.modulesPerLevel}
              onChange={(e) => updateField("modulesPerLevel", Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
              style={inputStyle}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Durée module (j)</label>
            <input
              type="number"
              min={1}
              max={14}
              value={form.durationDays}
              onChange={(e) => updateField("durationDays", Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
              style={inputStyle}
            />
          </div>
        </div>

        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
          Estimation : <strong>{totalModules}</strong> modules · <strong>{estimatedMonths}</strong> mois
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">Provider IA</label>
          <div className="flex gap-3">
            {PROVIDERS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => updateField("provider", opt.value)}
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
        </div>

        <button
          onClick={handleGenerate}
          disabled={status === "generating" || !form.name.trim() || !form.targetJob.trim() || !form.domainId}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50 transition-all"
          style={{ background: "var(--primary)" }}
        >
          {status === "generating" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Génération en cours... (peut prendre 30–120s)
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Générer le parcours
            </>
          )}
        </button>

        {status === "generating" && (
          <div className="text-xs text-center animate-pulse" style={{ color: "var(--foreground-muted)" }}>
            L&apos;IA construit le syllabus, les modules et les exercices... 🧠
          </div>
        )}
      </div>

      {status === "error" && (
        <div className="border rounded-2xl px-5 py-4 text-sm"
          style={{ background: "rgba(239,68,68,0.05)", borderColor: "rgba(239,68,68,0.2)", color: "var(--error)" }}>
          ⚠️ {error}
        </div>
      )}

      {status === "done" && result && (
        <div className="border rounded-2xl overflow-hidden" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-5 py-4 border-b flex items-center gap-2"
            style={{ borderColor: "var(--border)", background: "rgba(16,185,129,0.05)" }}>
            <CheckCircle2 className="w-4 h-4" style={{ color: "var(--success)" }} />
            <span className="text-sm font-semibold" style={{ color: "var(--success)" }}>Parcours généré !</span>
            <span className="text-xs ml-auto px-2 py-0.5 rounded-full"
              style={{
                background: result.source === "ollama" ? "rgba(99,102,241,0.1)" : result.source === "openai" ? "rgba(16,185,129,0.1)" : "var(--surface-2)",
                color: result.source === "ollama" ? "var(--primary)" : result.source === "openai" ? "var(--success)" : "var(--foreground-muted)",
              }}>
              {result.source === "ollama" ? "🖥️ via Ollama" : result.source === "openai" ? "☁️ via OpenAI" : "📐 fallback structuré"}
            </span>
          </div>
          <div className="p-5 space-y-4">
            <div>
              <h3 className="font-bold text-lg">{result.track.name}</h3>
              <p className="text-sm font-mono" style={{ color: "var(--foreground-muted)" }}>{result.track.slug}</p>
            </div>

            <div className="space-y-3">
              {result.track.levels.map((level) => (
                <div key={level.id}>
                  <div className="text-sm font-semibold mb-1">{level.name}</div>
                  <div className="space-y-1.5">
                    {level.modules.map((module) => (
                      <div key={module.id} className="text-sm flex items-center gap-2">
                        <span className="font-mono text-xs" style={{ color: "var(--foreground-muted)" }}>{module.code}</span>
                        <span>{module.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => { setStatus("idle"); setResult(null) }}
                className="px-4 py-2 rounded-xl text-sm border"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
              >
                Régénérer
              </button>
              <button
                onClick={() => router.push(`/admin/tracks`)}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium text-white"
                style={{ background: "var(--primary)" }}
              >
                Voir les tracks <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
