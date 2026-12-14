// Vérification automatique d'une étape de guided project.
// CheckRunner v1 : l'état du workspace (fichiers) est envoyé par le client,
// matérialisé dans un dossier temporaire, et le check passe par la moulinette
// (docker isolé, réseau coupé). L'abstraction permet d'ajouter plus tard un
// runner in-browser (WebContainer) ou un pool de containers sans changer l'API.

import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, normalize } from "node:path"
import { executeScriptsInPreparedDir } from "./moulinette"

const MAX_FILES = 200
const MAX_FILE_BYTES = 512 * 1024
const MAX_TOTAL_BYTES = 5 * 1024 * 1024

export type WorkspaceFile = { path: string; content: string }

export type StepCheckResult = {
  passed: boolean
  output: string
  durationMs: number
  // true quand l'échec vient de la validation du workspace AVANT toute exécution :
  // la sortie ne peut alors contenir aucun contenu exfiltré, elle est sûre à renvoyer.
  workspaceError?: boolean
}

function validateWorkspaceFiles(files: WorkspaceFile[]): { ok: true } | { ok: false; reason: string } {
  if (!Array.isArray(files) || files.length === 0) return { ok: false, reason: "Workspace vide." }
  if (files.length > MAX_FILES) return { ok: false, reason: `Trop de fichiers (max ${MAX_FILES}).` }
  let total = 0
  for (const file of files) {
    const normalized = normalize(file.path)
    if (normalized.startsWith("..") || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) {
      return { ok: false, reason: `Chemin invalide : ${file.path.slice(0, 80)}` }
    }
    const size = Buffer.byteLength(file.content ?? "", "utf8")
    if (size > MAX_FILE_BYTES) return { ok: false, reason: `Fichier trop volumineux : ${file.path.slice(0, 80)}` }
    total += size
    if (total > MAX_TOTAL_BYTES) return { ok: false, reason: "Workspace trop volumineux." }
  }
  return { ok: true }
}

export async function runStepCheck(params: {
  files: WorkspaceFile[]
  checkCommand: string
  checkFiles?: WorkspaceFile[]
  timeoutMs?: number
  image?: string
}): Promise<StepCheckResult> {
  const validation = validateWorkspaceFiles(params.files)
  if (!validation.ok) {
    return { passed: false, output: validation.reason, durationMs: 0, workspaceError: true }
  }

  const workspaceRoot = await mkdtemp(join(tmpdir(), "los-stepcheck-"))
  try {
    // Deux étapes de staging distinctes : une erreur sur les fichiers APPRENANT
    // est un diagnostic sûr à renvoyer (elle ne dépend que de son input), mais une
    // erreur sur les fichiers CACHÉS révélerait leur layout (oracle par collision
    // de chemins) — elle est donc masquée comme un échec d'exécution.
    try {
      for (const file of params.files) {
        const target = join(workspaceRoot, normalize(file.path))
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, file.content ?? "", "utf8")
      }
    } catch {
      // Chemins en conflit (ex. "a" fichier et "a/b") ou écriture impossible :
      // l'erreur ne doit jamais remonter en rejection non gérée dans Express 4.
      return { passed: false, output: "Workspace invalide : chemins en conflit ou illisibles.", durationMs: 0, workspaceError: true }
    }
    try {
      // Tests cachés : écrits après les fichiers apprenant — en cas de collision
      // le test serveur écrase la version de l'apprenant (anti-triche).
      for (const file of params.checkFiles ?? []) {
        const normalized = normalize(file.path)
        if (normalized.startsWith("..") || normalized.startsWith("/")) continue
        const target = join(workspaceRoot, normalized)
        await mkdir(dirname(target), { recursive: true })
        await writeFile(target, file.content ?? "", "utf8")
      }
    } catch {
      return { passed: false, output: "La vérification n'a pas pu être préparée.", durationMs: 0 }
    }
    const results = await executeScriptsInPreparedDir(workspaceRoot, [
      { name: "step-check", command: params.checkCommand, timeoutMs: params.timeoutMs, image: params.image },
    ])
    const first = results[0]
    if (!first) return { passed: false, output: "Aucun résultat de vérification.", durationMs: 0 }
    return { passed: first.passed, output: first.output, durationMs: first.durationMs }
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true })
  }
}
