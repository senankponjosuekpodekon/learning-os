"use client"

// Exécution Node réelle dans le navigateur via WebContainers (StackBlitz).
// Nécessite l'isolation cross-origin (COOP/COEP) — appliquée par next.config.mjs
// uniquement sur les routes /dashboard/projects/*.
//
// MVP délibéré : sync des fichiers du workspace, exécution d'une commande,
// sortie terminal, preview live quand un serveur écoute. La VÉRIFICATION reste
// côté serveur (moulinette) — ce runtime est un outil d'itération, pas de preuve.

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Loader2, Play, Square, TerminalSquare } from "lucide-react"
import type { WebContainer, FileSystemTree } from "@webcontainer/api"

export type RunnerFile = { path: string; content: string }

function toTree(files: RunnerFile[]): FileSystemTree {
  const root: FileSystemTree = {}
  for (const f of files) {
    const clean = f.path.replace(/^\/+/, "")
    if (!clean) continue
    const parts = clean.split("/")
    let node = root as Record<string, unknown>
    for (const part of parts.slice(0, -1)) {
      if (!node[part]) node[part] = { directory: {} }
      node = (node[part] as { directory: Record<string, unknown> }).directory
    }
    node[parts[parts.length - 1]] = { file: { contents: f.content } }
  }
  return root
}

// Boot unique par page : le SDK rejette tout second boot. Singleton au niveau module —
// un remontage du composant (reset du workspace) réutilise la même instance.
let bootPromise: Promise<WebContainer> | null = null
function bootOnce(): Promise<WebContainer> {
  if (!bootPromise) {
    bootPromise = import("@webcontainer/api").then(({ WebContainer }) => WebContainer.boot())
  }
  return bootPromise
}

// Parsing shell-like minimal : les arguments quotés ("…" ou '…') restent groupés.
function splitCommand(input: string): string[] {
  const out: string[] = []
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(input)) !== null) {
    out.push(m[1] ?? m[2] ?? m[3])
  }
  return out
}

export function WebContainerRunner({ files }: { files: RunnerFile[] }) {
  const t = useTranslations("projects")
  const [status, setStatus] = useState<"booting" | "ready" | "running" | "unsupported">("booting")
  const [command, setCommand] = useState("node index.js")
  const [output, setOutput] = useState("")
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const containerRef = useRef<WebContainer | null>(null)
  const processRef = useRef<{ kill: () => void } | null>(null)
  const bootError = useRef<string | null>(null)

  // Boot unique — WebContainer n'autorise qu'une instance par page.
  useEffect(() => {
    let cancelled = false
    if (typeof window === "undefined") return
    if (!window.crossOriginIsolated) {
      setStatus("unsupported")
      return
    }
    bootOnce()
      .then((instance) => {
        if (cancelled) return
        containerRef.current = instance
        instance.on("server-ready", (_port, url) => setPreviewUrl(url))
        setStatus("ready")
      })
      .catch((err) => {
        bootError.current = String(err)
        setStatus("unsupported")
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Sync des fichiers du workspace vers le conteneur (debounce — l'apprenant tape).
  useEffect(() => {
    if (status === "unsupported") return
    const timer = setTimeout(() => {
      containerRef.current?.mount(toTree(files)).catch(() => {})
    }, 600)
    return () => clearTimeout(timer)
  }, [files, status])

  async function run() {
    const instance = containerRef.current
    if (!instance || status === "running") return
    stop()
    setOutput("")
    setStatus("running")
    try {
      // Mount immédiat pour exécuter l'état exact du workspace au moment du clic.
      await instance.mount(toTree(files))
      const parts = splitCommand(command.trim())
      const proc = await instance.spawn(parts[0], parts.slice(1))
      processRef.current = proc
      proc.output.pipeTo(
        new WritableStream({
          write(chunk) {
            setOutput((prev) => (prev + chunk).slice(-20000))
          },
        })
      )
      proc.exit.then(() => {
        processRef.current = null
        setStatus((s) => (s === "running" ? "ready" : s))
      })
    } catch (err) {
      setOutput((prev) => prev + `\n${String(err)}\n`)
      setStatus("ready")
    }
  }

  function stop() {
    processRef.current?.kill()
    processRef.current = null
    setStatus((s) => (s === "running" ? "ready" : s))
  }

  if (status === "unsupported") {
    return (
      <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/10 p-3 text-sm text-yellow-200">
        {bootError.current ?? t("webcontainer_unsupported")}
      </div>
    )
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-black/30 p-3">
      <div className="flex items-center gap-2">
        <TerminalSquare className="h-4 w-4 text-emerald-400" />
        <input
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          className="flex-1 rounded border border-border bg-transparent px-2 py-1 font-mono text-xs"
          aria-label={t("webcontainer_command")}
        />
        {status === "running" ? (
          <button type="button" onClick={stop} className="flex items-center gap-1 rounded bg-red-600/80 px-2 py-1 text-xs text-white">
            <Square className="h-3 w-3" /> {t("webcontainer_stop")}
          </button>
        ) : (
          <button
            type="button"
            onClick={run}
            disabled={status === "booting"}
            className="flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs text-white disabled:opacity-50"
          >
            {status === "booting" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-3 w-3" />}
            {status === "booting" ? t("webcontainer_booting") : t("webcontainer_run")}
          </button>
        )}
      </div>
      {output && (
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-black/60 p-2 font-mono text-[11px] text-emerald-100/90">
          {output}
        </pre>
      )}
      {previewUrl && (
        <iframe src={previewUrl} title={t("webcontainer_preview")} className="h-56 w-full rounded border border-border bg-white" />
      )}
    </div>
  )
}
