"use client"

import { useEffect, useMemo, useState } from "react"
import { apiFetch } from "@/lib/api"
import { CheckCircle2, ChevronRight, Loader2, Play, RotateCcw, Terminal } from "lucide-react"
import { WebContainerRunner } from "@/components/WebContainerRunner"

type Step = {
  id: string
  order: number
  title: string
  why: string
  instructions: string
  expectedResult: string
  hint: string | null
  solution: string | null
  isExercise: boolean
}
type Project = {
  code: string
  title: string
  promise: string
  previewDescription: string | null
  estimatedMinutes: number
  runtime: string
  starterFiles: Record<string, string> | null
  environmentNotes: string | null
  steps: Step[]
}
type Props = { code: string }

type WorkspaceFile = { path: string; content: string }

export default function ProjectClient({ code }: Props) {
  const [project, setProject] = useState<Project | null>(null)
  const [passed, setPassed] = useState<Set<string>>(new Set())
  const [files, setFiles] = useState<WorkspaceFile[]>([])
  const [activeOrder, setActiveOrder] = useState(1)
  const [output, setOutput] = useState("")
  const [checking, setChecking] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [ownerId, setOwnerId] = useState("")
  const [error, setError] = useState("")

  const activeStep = useMemo(() => project?.steps.find((step) => step.order === activeOrder) ?? project?.steps[0], [project, activeOrder])

  async function load() {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/projects/${code}`)
      if (!res.ok) throw new Error("Projet introuvable.")
      const data = await res.json()
      setProject(data.project)
      // Le workspace survit au refresh en localStorage (projet = une séance, pas d'état serveur).
      // La clé inclut le userId : sur un navigateur partagé, un autre compte ne récupère pas tes fichiers.
      let restored: WorkspaceFile[] | null = null
      try {
        const saved = window.localStorage.getItem(`los-workspace-${code}-${data.userId}`)
        if (saved) {
          const parsed = JSON.parse(saved) as WorkspaceFile[]
          if (Array.isArray(parsed) && parsed.every((f) => typeof f.path === "string" && typeof f.content === "string")) restored = parsed
        }
      } catch { /* stockage indisponible : on repart du starter */ }
      setFiles(restored ?? Object.entries(data.project.starterFiles ?? {}).map(([path, content]) => ({ path, content: String(content) })))
      setOwnerId(data.userId ?? "")
      setLoaded(true)
      setPassed(new Set((data.progress?.steps ?? []).filter((s: { passed: boolean }) => s.passed).map((s: { stepId: string }) => s.stepId)))
      if (!data.progress) await apiFetch(`/api/projects/${code}/start`, { method: "POST" })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de chargement.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [code])

  useEffect(() => {
    // Gate sur `loaded` : si le fetch échoue, on ne doit pas écraser la sauvegarde avec un workspace vide.
    if (loaded && ownerId) {
      try { window.localStorage.setItem(`los-workspace-${code}-${ownerId}`, JSON.stringify(files)) } catch { /* quota */ }
    }
  }, [files, code, ownerId, loaded])

  function addFile() {
    const path = window.prompt("Chemin du fichier (ex. index.js)")
    if (!path?.trim() || path.includes("..") || path.startsWith("/")) return
    const clean = path.trim().replace(/^\/+/, "")
    const conflict = files.some((f) =>
      f.path === clean || f.path.startsWith(`${clean}/`) || clean.startsWith(`${f.path}/`)
    )
    if (conflict) return
    setFiles((current) => [...current, { path: clean, content: "" }])
  }

  function removeFile(path: string) {
    setFiles((current) => current.filter((f) => f.path !== path))
  }

  async function checkStep() {
    if (!activeStep) return
    setChecking(true)
    setOutput("")
    try {
      const res = await apiFetch(`/api/projects/${code}/steps/${activeStep.order}/check`, {
        method: "POST",
        body: JSON.stringify({ files }),
      })
      const data = await res.json()
      setOutput(data.output ?? "")
      if (data.passed) {
        setPassed((current) => new Set(current).add(activeStep.id))
        const next = project?.steps.find((step) => step.order > activeStep.order)
        if (next) setActiveOrder(next.order)
      }
    } catch (err) {
      setOutput(err instanceof Error ? err.message : "Erreur pendant la vérification.")
    } finally {
      setChecking(false)
    }
  }

  async function reset() {
    try { window.localStorage.removeItem(`los-workspace-${code}-${ownerId}`) } catch { /* noop */ }
    await apiFetch(`/api/projects/${code}/reset`, { method: "POST" })
    await load()
    setOutput("")
  }

  if (loading) return <div className="p-8 text-sm opacity-70">Chargement du projet…</div>
  if (error || !project) return <div className="p-8 text-sm text-red-500">{error || "Projet introuvable."}</div>

  return (
    <main className="min-h-screen p-4 lg:p-6" style={{ background: "var(--background)" }}>
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider opacity-60">Guided project · {project.estimatedMinutes} min</p>
            <h1 className="text-2xl font-bold">{project.title}</h1>
            <p className="mt-1 text-sm opacity-75">{project.promise}</p>
          </div>
          <button onClick={() => void reset()} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: "var(--border)" }}><RotateCcw size={14} /> Réinitialiser</button>
        </header>

        <div className="grid min-h-[680px] gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="overflow-auto rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            {project.previewDescription && <div className="mb-5 rounded-xl p-4 text-sm" style={{ background: "var(--surface-2)" }}><strong>Ce que tu vas construire</strong><p className="mt-1 opacity-80">{project.previewDescription}</p></div>}
            {project.environmentNotes && <p className="mb-5 text-xs opacity-60">Environnement : {project.environmentNotes}</p>}
            <div className="mb-6 flex flex-wrap gap-2">{project.steps.map((step) => <button key={step.id} onClick={() => setActiveOrder(step.order)} className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs" style={{ borderColor: passed.has(step.id) ? "var(--success)" : "var(--border)", color: passed.has(step.id) ? "var(--success)" : undefined }}><span>{step.order}</span>{passed.has(step.id) && <CheckCircle2 size={12} />}</button>)}</div>
            {activeStep && <article>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-60">Étape {activeStep.order}{activeStep.isExercise ? " · Exercice ouvert" : ""}</p>
              <h2 className="mt-2 text-xl font-semibold">{activeStep.title}</h2>
              <div className="mt-4 rounded-xl border-l-2 p-3 text-sm" style={{ borderColor: "var(--primary)" }}><strong>Pourquoi</strong><p className="mt-1 opacity-80">{activeStep.why}</p></div>
              <div className="prose prose-sm mt-5 max-w-none whitespace-pre-wrap">{activeStep.instructions}</div>
              <div className="mt-5 rounded-xl p-3 text-sm" style={{ background: "var(--surface-2)" }}><strong>Résultat attendu</strong><p className="mt-1 opacity-80">{activeStep.expectedResult}</p></div>
              {activeStep.hint && <details className="mt-3 text-sm"><summary className="cursor-pointer opacity-70">Afficher un indice</summary><p className="mt-2 whitespace-pre-wrap opacity-80">{activeStep.hint}</p></details>}
              <button disabled={checking} onClick={() => void checkStep()} className="mt-6 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--primary)" }}>{checking ? <Loader2 className="animate-spin" size={16} /> : <Play size={16} />} Vérifier cette étape</button>
            </article>}
          </section>

          <section className="flex flex-col overflow-hidden rounded-2xl border" style={{ background: "#111827", borderColor: "var(--border)" }}>
            <div className="flex items-center gap-2 border-b px-4 py-3 text-xs text-white/70" style={{ borderColor: "#374151" }}><Terminal size={14} /> Workspace · {project.runtime}
              <button onClick={addFile} className="ml-auto rounded-md border border-white/20 px-2 py-1 text-xs text-white/80 hover:bg-white/10">+ Fichier</button></div>
            <div className="flex-1 overflow-auto p-4">
              {files.length === 0 && <p className="text-sm text-white/50">Le starter sera injecté ici. Ajoute un fichier pour commencer.</p>}
              {files.map((file, index) => <div key={file.path} className="mb-4"><div className="mb-1 flex items-center justify-between"><label className="block font-mono text-xs text-white/60">{file.path}</label><button onClick={() => removeFile(file.path)} className="text-xs text-white/40 hover:text-red-400">supprimer</button></div><textarea value={file.content} onChange={(event) => setFiles((current) => current.map((item, i) => i === index ? { ...item, content: event.target.value } : item))} spellCheck={false} className="min-h-32 w-full resize-y rounded-lg border bg-black/30 p-3 font-mono text-sm text-white outline-none focus:border-indigo-400" /></div>)}
              {project.runtime === "WEBCONTAINER" && process.env.NEXT_PUBLIC_WEBCONTAINER_ENABLED !== "false" && <WebContainerRunner files={files} />}
              {/* Feature-flag : mettre NEXT_PUBLIC_WEBCONTAINER_ENABLED=false coupe le runtime
                  in-browser (licence WebContainers requise pour usage commercial) — la vérification
                  serveur reste utilisable, l'éditeur de fichiers est inchangé. */}
              {output && <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-xs text-white/80">{output}</pre>}
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
