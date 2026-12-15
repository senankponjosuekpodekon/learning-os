"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { apiFetch } from "@/lib/api"
import { Plus, Trash2, ArrowUp, ArrowDown, Save, Send, FlaskConical, ChevronDown, ChevronRight } from "lucide-react"

type Step = {
  id?: string
  order: number
  title: string
  why: string
  instructions: string
  expectedResult: string
  hint?: string | null
  solution?: string | null
  checkType?: string | null
  checkCommand?: string | null
  checkFiles?: Record<string, string> | null
  checkConfig?: Record<string, unknown> | null
  checkTimeoutMs?: number
  isExercise: boolean
}

type ProjectData = {
  id?: string
  moduleId?: string | null
  code: string
  title: string
  promise: string
  previewDescription?: string | null
  estimatedMinutes: number
  runtime: string
  starterFiles?: Record<string, string> | null
  environmentNotes?: string | null
  nextProjectId?: string | null
  status?: string
  steps: Step[]
}

type LintIssue = { code: string; message: string; stepOrder?: number }

type ModuleOption = { id: string; code: string; title: string }
type ProjectOption = { id: string; code: string; title: string }

const RUNTIMES = ["WEBCONTAINER", "JUPYTERLITE", "CONTAINER", "NONE"]

function emptyStep(order: number): Step {
  return {
    order,
    title: "",
    why: "",
    instructions: "",
    expectedResult: "",
    hint: "",
    solution: "",
    checkType: "COMMAND",
    checkCommand: "",
    checkFiles: null,
    checkConfig: null,
    checkTimeoutMs: 30000,
    isExercise: false,
  }
}

const inputStyle = {
  background: "var(--surface-2)",
  borderColor: "var(--border)",
  color: "var(--foreground)",
}

export default function ProjectEditor({
  initialProject,
  modules,
  projects,
}: {
  initialProject: ProjectData | null
  modules: ModuleOption[]
  projects: ProjectOption[]
}) {
  const t = useTranslations("admin_projects")
  const router = useRouter()
  const [project, setProject] = useState<ProjectData>(
    initialProject ?? {
      code: "",
      title: "",
      promise: "",
      previewDescription: "",
      estimatedMinutes: 45,
      runtime: "WEBCONTAINER",
      starterFiles: null,
      environmentNotes: "",
      steps: [emptyStep(1), emptyStep(2), emptyStep(3)],
    }
  )
  const [lintIssues, setLintIssues] = useState<LintIssue[]>([])
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [error, setError] = useState("")
  const [warning, setWarning] = useState("")
  const [expandedSteps, setExpandedSteps] = useState<Set<number>>(new Set([1]))
  const [filesText, setFilesText] = useState(() =>
    initialProject?.starterFiles ? JSON.stringify(initialProject.starterFiles, null, 2) : ""
  )

  const isNew = !project.id

  const update = (patch: Partial<ProjectData>) => setProject((p) => ({ ...p, ...patch }))

  const updateStep = (index: number, patch: Partial<Step>) => {
    setProject((p) => {
      const steps = [...p.steps]
      steps[index] = { ...steps[index], ...patch }
      return { ...p, steps }
    })
  }

  const moveStep = (index: number, dir: -1 | 1) => {
    setProject((p) => {
      const steps = [...p.steps]
      const target = index + dir
      if (target < 0 || target >= steps.length) return p
      ;[steps[index], steps[target]] = [steps[target], steps[index]]
      return { ...p, steps: steps.map((s, i) => ({ ...s, order: i + 1 })) }
    })
  }

  const removeStep = (index: number) => {
    setProject((p) => ({
      ...p,
      steps: p.steps.filter((_, i) => i !== index).map((s, i) => ({ ...s, order: i + 1 })),
    }))
  }

  const addStep = () => {
    setProject((p) => ({ ...p, steps: [...p.steps, emptyStep(p.steps.length + 1)] }))
  }

  const toggleStep = (order: number) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev)
      if (next.has(order)) next.delete(order)
      else next.add(order)
      return next
    })
  }

  const buildPayload = () => {
    let starterFiles: Record<string, string> | null = null
    if (filesText.trim()) {
      try {
        starterFiles = JSON.parse(filesText)
      } catch {
        throw new Error(t("files_json_invalid"))
      }
    }
    return {
      // null explicite (et non omission) pour les champs effaçables — sinon
      // l'ancienne valeur est conservée côté serveur et l'édition semble perdue.
      moduleId: project.moduleId || null,
      code: project.code,
      title: project.title,
      promise: project.promise,
      previewDescription: project.previewDescription || null,
      estimatedMinutes: project.estimatedMinutes,
      runtime: project.runtime,
      starterFiles: starterFiles ?? null,
      environmentNotes: project.environmentNotes || null,
      nextProjectId: project.nextProjectId || null,
      steps: project.steps.map((s, i) => ({
        ...s,
        order: i + 1,
        hint: s.hint || null,
        solution: s.solution || null,
        checkType: s.checkType || "COMMAND",
        checkCommand: s.checkCommand || null,
        checkFiles: s.checkFiles && Object.keys(s.checkFiles).length > 0 ? s.checkFiles : null,
        checkConfig: s.checkConfig && Object.keys(s.checkConfig).length > 0 ? s.checkConfig : null,
      })),
    }
  }

  const save = async (): Promise<string | null> => {
    setStatus("saving")
    setError("")
    setWarning("")
    try {
      const payload = buildPayload()
      const res = await apiFetch(isNew ? "/api/admin/projects" : `/api/admin/projects/${project.id}`, {
        method: isNew ? "POST" : "PUT",
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? t("save_error"))
        setStatus("error")
        return null
      }
      setProject((p) => ({ ...p, ...data.project }))
      setLintIssues(data.lintIssues ?? [])
      if (data.warning) setWarning(data.warning)
      setStatus("saved")
      if (isNew) {
        router.replace(`/admin/projects/${data.project.id}`)
      }
      return data.project.id as string
    } catch (err) {
      setError(err instanceof Error ? err.message : t("network_error"))
      setStatus("error")
      return null
    }
  }

  const runLint = async () => {
    // Lint du brouillon SANS sauvegarder : sinon ce bouton persisterait les
    // suppressions d'étapes (cascade sur la progression) avant même d'afficher
    // les problèmes — et pourrait dépublier le projet.
    if (!project.id) {
      setError(t("lint_requires_save"))
      return
    }
    try {
      const payload = buildPayload()
      const res = await apiFetch(`/api/admin/projects/${project.id}/lint`, {
        method: "POST",
        body: JSON.stringify({ project: payload }),
      })
      if (res.ok) {
        const data = await res.json()
        setLintIssues(data.issues ?? [])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("network_error"))
    }
  }

  const publish = async () => {
    const id = await save()
    if (!id) return
    const res = await apiFetch(`/api/admin/projects/${id}/publish`, { method: "POST" })
    const data = await res.json()
    if (!res.ok) {
      setLintIssues(data.issues ?? [])
      setError(data.error ?? t("publish_error"))
      setStatus("error")
    } else {
      setProject((p) => ({ ...p, status: "PUBLISHED" }))
      setLintIssues([])
    }
  }

  const setProjectStatus = async (newStatus: string) => {
    const res = await apiFetch(`/api/admin/projects/${project.id}/status`, {
      method: "POST",
      body: JSON.stringify({ status: newStatus }),
    })
    if (res.ok) setProject((p) => ({ ...p, status: newStatus }))
  }

  const errataSteps = new Set(lintIssues.filter((i) => i.stepOrder).map((i) => i.stepOrder))

  return (
    <div className="space-y-6">
      {/* Métadonnées */}
      <section className="rounded-xl border p-5 space-y-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <h2 className="font-semibold">{t("section_meta")}</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_title")}</span>
            <input
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              value={project.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder={t("field_title_placeholder")}
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_code")}</span>
            <input
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
              style={inputStyle}
              value={project.code}
              onChange={(e) => update({ code: e.target.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
              placeholder="deploy-api-rest"
              disabled={!isNew}
            />
          </label>
          <label className="space-y-1 block md:col-span-2">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_promise")}</span>
            <textarea
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              rows={2}
              value={project.promise}
              onChange={(e) => update({ promise: e.target.value })}
              placeholder={t("field_promise_placeholder")}
            />
          </label>
          <label className="space-y-1 block md:col-span-2">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_preview")}</span>
            <textarea
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              rows={2}
              value={project.previewDescription ?? ""}
              onChange={(e) => update({ previewDescription: e.target.value })}
              placeholder={t("field_preview_placeholder")}
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_minutes")}</span>
            <input
              type="number"
              min={5}
              max={240}
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              value={project.estimatedMinutes}
              onChange={(e) => update({ estimatedMinutes: Number(e.target.value) })}
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_runtime")}</span>
            <select
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              value={project.runtime}
              onChange={(e) => update({ runtime: e.target.value })}
            >
              {RUNTIMES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_module")}</span>
            <select
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              value={project.moduleId ?? ""}
              onChange={(e) => update({ moduleId: e.target.value || null })}
            >
              <option value="">{t("no_module")}</option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>{m.code} — {m.title}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_next")}</span>
            <select
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              value={project.nextProjectId ?? ""}
              onChange={(e) => update({ nextProjectId: e.target.value || null })}
            >
              <option value="">{t("no_next")}</option>
              {projects.filter((p) => p.id !== project.id).map((p) => (
                <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 block md:col-span-2">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_env_notes")}</span>
            <textarea
              className="w-full px-3 py-2 rounded-lg border text-sm"
              style={inputStyle}
              rows={2}
              value={project.environmentNotes ?? ""}
              onChange={(e) => update({ environmentNotes: e.target.value })}
              placeholder={t("field_env_notes_placeholder")}
            />
          </label>
          <label className="space-y-1 block md:col-span-2">
            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("field_starter_files")}</span>
            <textarea
              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
              style={inputStyle}
              rows={4}
              value={filesText}
              onChange={(e) => setFilesText(e.target.value)}
              placeholder='{"index.js": "console.log(\"hello\")", "README.md": "# Projet"}'
            />
          </label>
        </div>
      </section>

      {/* Étapes */}
      <section className="rounded-xl border p-5 space-y-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t("section_steps", { count: project.steps.length })}</h2>
          <button
            onClick={addStep}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm"
            style={{ borderColor: "var(--border)" }}
          >
            <Plus className="w-3.5 h-3.5" /> {t("add_step")}
          </button>
        </div>
        <div className="space-y-3">
          {project.steps.map((step, index) => {
            const expanded = expandedSteps.has(step.order)
            const hasErrata = errataSteps.has(step.order)
            return (
              <div
                key={index}
                className="rounded-lg border"
                style={{
                  borderColor: hasErrata ? "#f59e0b" : "var(--border)",
                  background: "var(--surface-2)",
                }}
              >
                <div
                  className="flex items-center gap-2 px-3 py-2.5 cursor-pointer select-none"
                  onClick={() => toggleStep(step.order)}
                >
                  {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <span className="text-xs font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--surface)" }}>
                    {step.order}
                  </span>
                  <span className="text-sm font-medium flex-1 truncate">{step.title || t("untitled_step")}</span>
                  {step.isExercise && (
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(99,102,241,0.12)", color: "var(--primary)" }}>
                      {t("exercise_badge")}
                    </span>
                  )}
                  {((step.checkType ?? "COMMAND") === "COMMAND" ? step.checkCommand : (step.checkConfig as { file?: string } | null)?.file) && (
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.12)", color: "#15803d" }}>
                      check
                    </span>
                  )}
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => moveStep(index, -1)} disabled={index === 0} className="p-1 rounded hover:opacity-70 disabled:opacity-30">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => moveStep(index, 1)} disabled={index === project.steps.length - 1} className="p-1 rounded hover:opacity-70 disabled:opacity-30">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => removeStep(index)} className="p-1 rounded hover:opacity-70" style={{ color: "#dc2626" }}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {expanded && (
                  <div className="px-4 pb-4 space-y-3 border-t" style={{ borderColor: "var(--border)" }}>
                    <div className="grid md:grid-cols-2 gap-3 pt-3">
                      <label className="space-y-1 block">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_title")}</span>
                        <input
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          value={step.title}
                          onChange={(e) => updateStep(index, { title: e.target.value })}
                        />
                      </label>
                      <label className="flex items-center gap-2 pt-6">
                        <input
                          type="checkbox"
                          checked={step.isExercise}
                          onChange={(e) => updateStep(index, { isExercise: e.target.checked })}
                        />
                        <span className="text-sm">{t("step_is_exercise")}</span>
                      </label>
                      <label className="space-y-1 block md:col-span-2">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_why")}</span>
                        <textarea
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          rows={2}
                          value={step.why}
                          onChange={(e) => updateStep(index, { why: e.target.value })}
                          placeholder={t("step_why_placeholder")}
                        />
                      </label>
                      <label className="space-y-1 block md:col-span-2">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_instructions")}</span>
                        <textarea
                          className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                          style={inputStyle}
                          rows={5}
                          value={step.instructions}
                          onChange={(e) => updateStep(index, { instructions: e.target.value })}
                        />
                      </label>
                      <label className="space-y-1 block md:col-span-2">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_expected")}</span>
                        <textarea
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          rows={2}
                          value={step.expectedResult}
                          onChange={(e) => updateStep(index, { expectedResult: e.target.value })}
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_hint")}</span>
                        <textarea
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          rows={2}
                          value={step.hint ?? ""}
                          onChange={(e) => updateStep(index, { hint: e.target.value })}
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_solution")}</span>
                        <textarea
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          rows={2}
                          value={step.solution ?? ""}
                          onChange={(e) => updateStep(index, { solution: e.target.value })}
                        />
                      </label>
                      <label className="space-y-1 block md:col-span-2">
                        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_check_type")}</span>
                        <select
                          className="w-full px-3 py-2 rounded-lg border text-sm"
                          style={inputStyle}
                          value={step.checkType ?? "COMMAND"}
                          onChange={(e) => updateStep(index, { checkType: e.target.value })}
                        >
                          <option value="COMMAND">{t("check_type_command")}</option>
                          <option value="FILE_ASSERT">{t("check_type_file_assert")}</option>
                          <option value="AI_REVIEW">{t("check_type_ai_review")}</option>
                        </select>
                      </label>
                      {(step.checkType ?? "COMMAND") === "COMMAND" && (
                        <>
                          <label className="space-y-1 block md:col-span-2">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_check")}</span>
                            <input
                              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                              style={inputStyle}
                              value={step.checkCommand ?? ""}
                              onChange={(e) => updateStep(index, { checkCommand: e.target.value })}
                              placeholder="node verify.js"
                            />
                            <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("step_check_help")}</p>
                          </label>
                          <div className="md:col-span-2">
                            <CheckFilesEditor
                              value={step.checkFiles ?? null}
                              onChange={(files) => updateStep(index, { checkFiles: files })}
                            />
                          </div>
                        </>
                      )}
                      {step.checkType === "FILE_ASSERT" && (
                        <>
                          <label className="space-y-1 block">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_file")}</span>
                            <input
                              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                              style={inputStyle}
                              value={(step.checkConfig?.file as string) ?? ""}
                              onChange={(e) => updateStep(index, { checkConfig: { ...step.checkConfig, file: e.target.value } })}
                              placeholder="workflow.json"
                            />
                          </label>
                          <label className="flex items-center gap-2 pt-6">
                            <input
                              type="checkbox"
                              checked={Boolean(step.checkConfig?.mustBeJson)}
                              onChange={(e) => updateStep(index, { checkConfig: { ...step.checkConfig, mustBeJson: e.target.checked } })}
                            />
                            <span className="text-sm">{t("check_must_be_json")}</span>
                          </label>
                          <label className="space-y-1 block md:col-span-2">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_must_contain")}</span>
                            <textarea
                              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                              style={inputStyle}
                              rows={3}
                              value={((step.checkConfig?.mustContain as string[]) ?? []).join("\n")}
                              onChange={(e) =>
                                updateStep(index, {
                                  checkConfig: { ...step.checkConfig, mustContain: e.target.value.split("\n").filter((l) => l.trim()) },
                                })
                              }
                              placeholder={t("check_must_contain_placeholder")}
                            />
                          </label>
                          <label className="space-y-1 block md:col-span-2">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_json_keys")}</span>
                            <input
                              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                              style={inputStyle}
                              value={((step.checkConfig?.jsonKeys as string[]) ?? []).join(", ")}
                              onChange={(e) =>
                                updateStep(index, {
                                  checkConfig: { ...step.checkConfig, jsonKeys: e.target.value.split(",").map((k) => k.trim()).filter(Boolean) },
                                })
                              }
                              placeholder="nodes.0.type, connections"
                            />
                          </label>
                        </>
                      )}
                      {step.checkType === "AI_REVIEW" && (
                        <>
                          <label className="space-y-1 block">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_file")}</span>
                            <input
                              className="w-full px-3 py-2 rounded-lg border text-sm font-mono"
                              style={inputStyle}
                              value={(step.checkConfig?.file as string) ?? ""}
                              onChange={(e) => updateStep(index, { checkConfig: { ...step.checkConfig, file: e.target.value } })}
                              placeholder="cv.md"
                            />
                          </label>
                          <label className="space-y-1 block">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_min_score")}</span>
                            <input
                              type="number" min={0} max={100}
                              className="w-full px-3 py-2 rounded-lg border text-sm"
                              style={inputStyle}
                              value={Math.round(((step.checkConfig?.minScore as number) ?? 0.6) * 100)}
                              onChange={(e) => updateStep(index, { checkConfig: { ...step.checkConfig, minScore: Number(e.target.value) / 100 } })}
                            />
                          </label>
                          <label className="space-y-1 block md:col-span-2">
                            <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("check_rubric")}</span>
                            <textarea
                              className="w-full px-3 py-2 rounded-lg border text-sm"
                              style={inputStyle}
                              rows={5}
                              value={(step.checkConfig?.rubric as string) ?? ""}
                              onChange={(e) => updateStep(index, { checkConfig: { ...step.checkConfig, rubric: e.target.value } })}
                              placeholder={t("check_rubric_placeholder")}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Lint */}
      {lintIssues.length > 0 && (
        <section className="rounded-xl border p-5" style={{ borderColor: "#f59e0b", background: "rgba(245,158,11,0.06)" }}>
          <h2 className="font-semibold mb-3">{t("lint_title", { count: lintIssues.length })}</h2>
          <ul className="space-y-1.5">
            {lintIssues.map((issue, i) => (
              <li key={i} className="text-sm flex gap-2">
                <span className="font-mono text-xs px-1.5 py-0.5 rounded shrink-0 h-fit" style={{ background: "rgba(245,158,11,0.15)" }}>
                  {issue.code}{issue.stepOrder ? ` · ${t("lint_step")} ${issue.stepOrder}` : ""}
                </span>
                <span>{issue.message}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={save}
          disabled={status === "saving"}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border"
          style={{ borderColor: "var(--border)" }}
        >
          <Save className="w-4 h-4" /> {status === "saving" ? t("saving") : t("save")}
        </button>
        {!isNew && (
          <>
            <button
              onClick={runLint}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border"
              style={{ borderColor: "var(--border)" }}
            >
              <FlaskConical className="w-4 h-4" /> {t("run_lint")}
            </button>
            {project.status !== "PUBLISHED" ? (
              <button
                onClick={publish}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
                style={{ background: "var(--primary)", color: "white" }}
              >
                <Send className="w-4 h-4" /> {t("publish")}
              </button>
            ) : (
              <button
                onClick={() => setProjectStatus("ARCHIVED")}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border"
                style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
              >
                {t("archive")}
              </button>
            )}
          </>
        )}
        {status === "saved" && lintIssues.length === 0 && (
          <span className="text-sm" style={{ color: "#15803d" }}>{t("saved_ok")}</span>
        )}
        {warning && <span className="text-sm" style={{ color: "#b45309" }}>{warning}</span>}
        {error && <span className="text-sm" style={{ color: "#dc2626" }}>{error}</span>}
      </div>
    </div>
  )
}

function CheckFilesEditor({
  value,
  onChange,
}: {
  value: Record<string, string> | null
  onChange: (files: Record<string, string> | null) => void
}) {
  const t = useTranslations("admin_projects")
  const entries = Object.entries(value ?? {})

  const updateEntry = (oldPath: string, newPath: string, content: string) => {
    // Renommage vers un chemin déjà pris : on refuse — sinon un fichier serait perdu.
    if (newPath !== oldPath && value && newPath in value) return
    const next: Record<string, string> = {}
    for (const [p, c] of entries) {
      next[p === oldPath ? newPath : p] = p === oldPath ? content : c
    }
    onChange(Object.keys(next).length > 0 ? next : null)
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>{t("step_check_files")}</span>
        <button
          onClick={() => {
            // Nom garanti unique — sinon l'ajout écrase silencieusement un fichier existant.
            let n = entries.length + 1
            while (value && `verify-${n}.js` in value) n += 1
            onChange({ ...(value ?? {}), [`verify-${n}.js`]: "" })
          }}
          className="text-xs flex items-center gap-1 px-2 py-1 rounded border"
          style={{ borderColor: "var(--border)" }}
        >
          <Plus className="w-3 h-3" /> {t("add_check_file")}
        </button>
      </div>
      <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("step_check_files_help")}</p>
      {entries.map(([path, content], i) => (
        <div key={i} className="rounded-lg border p-2 space-y-1.5" style={{ borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2">
            <input
              className="flex-1 px-2 py-1 rounded border text-xs font-mono"
              style={inputStyle}
              value={path}
              onChange={(e) => updateEntry(path, e.target.value, content)}
            />
            <button
              onClick={() => {
                const next = { ...(value ?? {}) }
                delete next[path]
                onChange(Object.keys(next).length > 0 ? next : null)
              }}
              className="p-1"
              style={{ color: "#dc2626" }}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            className="w-full px-2 py-1 rounded border text-xs font-mono"
            style={inputStyle}
            rows={4}
            value={content}
            onChange={(e) => updateEntry(path, path, e.target.value)}
            placeholder="// test caché — process.exit(1) si échec"
          />
        </div>
      ))}
    </div>
  )
}
