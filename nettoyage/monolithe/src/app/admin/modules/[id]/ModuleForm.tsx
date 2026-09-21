"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2, Save, Eye, EyeOff, Link as LinkIcon, FileUp, CheckCircle2 } from "lucide-react"
import { UploadButton } from "@/lib/uploadthing"

type Exercise = { id?: string; title: string; description: string; order: number; difficulty: number; isDefi?: boolean }
type Skill = { id?: string; name: string }
type Level = { id: string; name: string; order: number; track: { name: string; domain: { name: string } } }
type Module = {
  id: string; code: string; title: string; description: string
  level: string; order: number; durationDays: number; gpaWeight: number
  pdfUrl: string | null; isPublished: boolean; levelId: string
  exercises: Exercise[]; skills: Skill[]
}

const levelOptions = ["BEGINNER", "INTERMEDIATE", "ADVANCED"]

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--foreground)" }}>
        {label}
      </label>
      {children}
    </div>
  )
}

function Input({ value, onChange, placeholder, type = "text" }: {
  value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border transition-colors"
      style={{
        background: "var(--surface-2)", borderColor: "var(--border)",
        color: "var(--foreground)",
      }}
    />
  )
}

function Textarea({ value, onChange, placeholder, rows = 3 }: {
  value: string; onChange: (v: string) => void; placeholder?: string; rows?: number
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border resize-none transition-colors"
      style={{
        background: "var(--surface-2)", borderColor: "var(--border)",
        color: "var(--foreground)",
      }}
    />
  )
}

export default function ModuleForm({ module, levels }: { module: Module | null; levels: Level[] }) {
  const router = useRouter()
  const isNew = !module

  const [form, setForm] = useState({
    levelId: module?.levelId ?? levels[0]?.id ?? "",
    code: module?.code ?? "",
    title: module?.title ?? "",
    description: module?.description ?? "",
    level: module?.level ?? "BEGINNER",
    order: module?.order ?? 1,
    durationDays: module?.durationDays ?? 3,
    gpaWeight: module?.gpaWeight ?? 1,
    pdfUrl: module?.pdfUrl ?? "",
    isPublished: module?.isPublished ?? false,
  })

  const [exercises, setExercises] = useState<Exercise[]>(
    module?.exercises ?? [{ title: "", description: "", order: 1, difficulty: 1 }]
  )
  const [skills, setSkills] = useState<Skill[]>(
    module?.skills ?? [{ name: "" }]
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const addExercise = () =>
    setExercises((prev) => [...prev, { title: "", description: "", order: prev.length + 1, difficulty: 1 }])

  const removeExercise = (i: number) =>
    setExercises((prev) => prev.filter((_, idx) => idx !== i))

  const updateExercise = (i: number, field: keyof Exercise, value: string | number | boolean) =>
    setExercises((prev) => prev.map((e, idx) => idx === i ? { ...e, [field]: value } : e))

  const addSkill = () => setSkills((prev) => [...prev, { name: "" }])
  const removeSkill = (i: number) => setSkills((prev) => prev.filter((_, idx) => idx !== i))
  const updateSkill = (i: number, value: string) =>
    setSkills((prev) => prev.map((s, idx) => idx === i ? { ...s, name: value } : s))

  const handleSubmit = async () => {
    setError("")
    setSuccess("")
    if (!form.code || !form.title || !form.levelId) {
      setError("Code, titre et niveau sont requis.")
      return
    }
    setSaving(true)
    try {
      const res = await fetch(
        isNew ? "/api/admin/modules" : `/api/admin/modules/${module!.id}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            order: Number(form.order),
            durationDays: Number(form.durationDays),
            gpaWeight: Number(form.gpaWeight),
            exercises: exercises.filter((e) => e.title.trim()),
            skills: skills.filter((s) => s.name.trim()),
          }),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Erreur serveur.")
      } else {
        setSuccess(isNew ? "Module créé avec succès !" : "Module mis à jour !")
        if (isNew) router.push(`/admin/modules/${data.id}`)
      }
    } catch {
      setError("Erreur réseau.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Infos générales */}
      <div className="border rounded-2xl p-6 space-y-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
          Informations générales
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Code *">
            <Input value={form.code} onChange={(v) => setForm({ ...form, code: v })} placeholder="WEB-01" />
          </Field>
          <Field label="Niveau Parcours *">
            <select
              value={form.levelId}
              onChange={(e) => setForm({ ...form, levelId: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            >
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.track.domain.name} › {l.track.name} › {l.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Titre *">
          <Input value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="Introduction au HTML" />
        </Field>

        <Field label="Description">
          <Textarea value={form.description} onChange={(v) => setForm({ ...form, description: v })}
            placeholder="Contenu pédagogique du module..." rows={3} />
        </Field>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Field label="Difficulté">
            <select
              value={form.level}
              onChange={(e) => setForm({ ...form, level: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none border"
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--foreground)" }}
            >
              {levelOptions.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Ordre">
            <Input type="number" value={form.order} onChange={(v) => setForm({ ...form, order: Number(v) })} />
          </Field>
          <Field label="Durée (jours)">
            <Input type="number" value={form.durationDays} onChange={(v) => setForm({ ...form, durationDays: Number(v) })} />
          </Field>
          <Field label="Coef. GPA">
            <Input type="number" value={form.gpaWeight} onChange={(v) => setForm({ ...form, gpaWeight: Number(v) })} />
          </Field>
        </div>

        <Field label="PDF du brief">
          <div className="space-y-2">
            {/* Zone upload */}
            <div className="flex items-center gap-3">
              <UploadButton
                endpoint="modulePdf"
                onClientUploadComplete={(res) => {
                  if (res?.[0]?.ufsUrl) setForm({ ...form, pdfUrl: res[0].ufsUrl })
                }}
                onUploadError={(err) => alert(`Erreur upload : ${err.message}`)}
                appearance={{
                  button: {
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    color: "var(--foreground)",
                    borderRadius: "12px",
                    padding: "8px 16px",
                    fontSize: "13px",
                  },
                }}
                content={{ button: (<><FileUp className="w-4 h-4 mr-2 inline" />Uploader un PDF</>) }}
              />
              {form.pdfUrl && (
                <div className="flex items-center gap-1.5 text-xs" style={{ color: "var(--success)" }}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> PDF uploadé
                </div>
              )}
            </div>
            {/* Ou URL manuelle */}
            <div className="flex gap-2 items-center">
              <span className="text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>ou URL :</span>
              <div className="flex-1">
                <Input value={form.pdfUrl ?? ""} onChange={(v) => setForm({ ...form, pdfUrl: v })}
                  placeholder="https://..." />
              </div>
              {form.pdfUrl && (
                <a href={form.pdfUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs border flex-shrink-0"
                  style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                  <LinkIcon className="w-3.5 h-3.5" /> Voir
                </a>
              )}
            </div>
          </div>
        </Field>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setForm({ ...form, isPublished: !form.isPublished })}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl border transition-all"
            style={{
              borderColor: form.isPublished ? "var(--success)" : "var(--border)",
              background: form.isPublished ? "rgba(16,185,129,0.1)" : "transparent",
              color: form.isPublished ? "var(--success)" : "var(--foreground-muted)",
            }}
          >
            {form.isPublished ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {form.isPublished ? "Publié" : "Brouillon"}
          </button>
        </div>
      </div>

      {/* Exercices */}
      <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
            Exercices ({exercises.length})
          </h2>
          <button onClick={addExercise}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white"
            style={{ background: "var(--primary)" }}>
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </div>
        <div className="space-y-4">
          {exercises.map((ex, i) => (
            <div key={i} className="border rounded-xl p-4 space-y-3" style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>
                  Exercice {i + 1}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer" style={{ color: "var(--warning)" }}>
                    <input
                      type="checkbox"
                      checked={ex.isDefi ?? false}
                      onChange={(e) => updateExercise(i, "isDefi", e.target.checked)}
                      className="w-3.5 h-3.5"
                    />
                    Défi
                  </label>
                  <button onClick={() => removeExercise(i)} className="p-1 rounded hover:opacity-70"
                    style={{ color: "var(--error)" }}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <Input value={ex.title} onChange={(v) => updateExercise(i, "title", v)} placeholder="Titre de l'exercice" />
              <Textarea value={ex.description} onChange={(v) => updateExercise(i, "description", v)}
                placeholder="Description de l'exercice..." rows={2} />
              <div className="flex items-center gap-3">
                <label className="text-xs" style={{ color: "var(--foreground-muted)" }}>Difficulté :</label>
                {[1, 2, 3].map((d) => (
                  <button
                    key={d}
                    onClick={() => updateExercise(i, "difficulty", d)}
                    className="text-xs px-2.5 py-1 rounded-lg border transition-all"
                    style={{
                      borderColor: ex.difficulty === d ? "var(--primary)" : "var(--border)",
                      background: ex.difficulty === d ? "rgba(99,102,241,0.1)" : "transparent",
                      color: ex.difficulty === d ? "var(--primary)" : "var(--foreground-muted)",
                    }}
                  >
                    {"★".repeat(d)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Compétences */}
      <div className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "var(--foreground-muted)" }}>
            Compétences visées ({skills.length})
          </h2>
          <button onClick={addSkill}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg text-white"
            style={{ background: "var(--primary)" }}>
            <Plus className="w-3.5 h-3.5" /> Ajouter
          </button>
        </div>
        <div className="space-y-2">
          {skills.map((sk, i) => (
            <div key={i} className="flex gap-2">
              <div className="flex-1">
                <Input value={sk.name} onChange={(v) => updateSkill(i, v)} placeholder="Ex : Maîtriser les balises sémantiques" />
              </div>
              <button onClick={() => removeSkill(i)} className="px-3 py-2 rounded-xl hover:opacity-70"
                style={{ color: "var(--error)" }}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Feedback */}
      {error && (
        <div className="text-sm px-4 py-3 rounded-xl border" style={{ background: "rgba(239,68,68,0.08)", borderColor: "rgba(239,68,68,0.2)", color: "var(--error)" }}>
          {error}
        </div>
      )}
      {success && (
        <div className="text-sm px-4 py-3 rounded-xl border" style={{ background: "rgba(16,185,129,0.08)", borderColor: "rgba(16,185,129,0.2)", color: "var(--success)" }}>
          {success}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={() => router.push("/admin/modules")}
          className="text-sm px-4 py-2.5 rounded-xl border"
          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
        >
          Annuler
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex items-center gap-2 text-sm text-white px-6 py-2.5 rounded-xl font-medium disabled:opacity-60"
          style={{ background: "var(--primary)" }}
        >
          <Save className="w-4 h-4" />
          {saving ? "Enregistrement..." : isNew ? "Créer le module" : "Enregistrer"}
        </button>
      </div>
    </div>
  )
}
