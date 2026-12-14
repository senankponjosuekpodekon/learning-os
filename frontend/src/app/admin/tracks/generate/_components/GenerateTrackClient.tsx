"use client"
import { pollGenerationJob } from "@/lib/generation-job"
import { apiFetch } from "@/lib/api"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Sparkles, Loader2, CheckCircle2, ChevronRight } from "lucide-react"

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

function getProviders(t: ReturnType<typeof useTranslations>) {
  return [
    { value: "auto" as const, label: t("provider_auto_label"), desc: t("provider_auto_desc") },
    { value: "ollama" as const, label: t("provider_ollama_label"), desc: t("provider_ollama_desc") },
    { value: "openai" as const, label: t("provider_openai_label"), desc: t("provider_openai_desc") },
  ]
}

export type RequestPrefill = {
  trackRequestId: string
  forUserId: string
  name: string
  targetJob: string
  description: string
  domainId?: string
}

export default function GenerateTrackClient({ domains, prefill }: { domains: Domain[]; prefill?: RequestPrefill | null }) {
  const t = useTranslations("admin_track")
  const PROVIDERS = getProviders(t)
  const router = useRouter()

  const [form, setForm] = useState({
    domainId: prefill?.domainId ?? domains[0]?.id ?? "",
    name: prefill?.name ?? "",
    slug: prefill?.name ? prefill.name.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") : "",
    targetJob: prefill?.targetJob ?? "",
    description: prefill?.description ?? "",
    levelCount: 3,
    modulesPerLevel: 4,
    durationDays: 3,
    provider: "auto" as "auto" | "ollama" | "openai",
  })

  const [status, setStatus] = useState<"idle" | "generating" | "done" | "error">("idle")
  const [result, setResult] = useState<{
    track: GeneratedTrack
    source: string
    durationDays?: number
    critique?: { approved: boolean; issues: string[] } | null
  } | null>(null)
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
      const res = await apiFetch("/api/admin/tracks/generate", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          provider: form.provider === "auto" ? undefined : form.provider,
          ...(prefill ? { trackRequestId: prefill.trackRequestId, forUserId: prefill.forUserId } : {}),
        }),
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
          <label className="block text-sm font-medium mb-2">{t("domain_label")}</label>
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
          <label className="block text-sm font-medium mb-2">{t("name_label")}</label>
          <input
            value={form.name}
            onChange={(e) => updateField("name", e.target.value)}
            placeholder={t("name_placeholder")}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("slug_label")}</label>
          <input
            value={form.slug}
            onChange={(e) => updateField("slug", e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("target_job_label")}</label>
          <input
            value={form.targetJob}
            onChange={(e) => updateField("targetJob", e.target.value)}
            placeholder={t("target_job_placeholder")}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("description_label")}</label>
          <textarea
            value={form.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder={t("description_placeholder")}
            rows={3}
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
            style={inputStyle}
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium mb-2">{t("levels_label")}</label>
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
            <label className="block text-sm font-medium mb-2">{t("modules_per_level_label")}</label>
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
            <label className="block text-sm font-medium mb-2">{t("module_duration_label")}</label>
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
          {t("estimation", { modules: totalModules, months: estimatedMonths })}
        </div>

        <div>
          <label className="block text-sm font-medium mb-2">{t("provider_label")}</label>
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
              {t("generating_button")}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              {t("generate_button")}
            </>
          )}
        </button>

        {status === "generating" && (
          <div className="text-xs text-center animate-pulse" style={{ color: "var(--foreground-muted)" }}>
            {t("generating_message")}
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
              <h3 className="font-bold text-lg">{result.track.name}</h3>
              <p className="text-sm font-mono" style={{ color: "var(--foreground-muted)" }}>{result.track.slug}</p>
            </div>

            {result.critique && result.critique.issues.length > 0 && (
              <div className="border rounded-xl px-4 py-3 text-sm"
                style={{ background: "rgba(245,158,11,0.05)", borderColor: "rgba(245,158,11,0.25)" }}>
                <div className="font-medium mb-1" style={{ color: "var(--warning)" }}>
                  {t("critique_title")}
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {result.critique.issues.map((issue, i) => (
                    <li key={i}>{issue}</li>
                  ))}
                </ul>
              </div>
            )}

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
                {t("regenerate")}
              </button>
              <button
                onClick={() => router.push(`/admin/tracks`)}
                className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-medium text-white"
                style={{ background: "var(--primary)" }}
              >
                {t("view_tracks")} <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
