import { chmod, mkdtemp, readdir, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { performance } from "node:perf_hooks"
import AdmZip from "adm-zip"
import { fetchWithRetry } from "./fetch-retry"
import { githubApiHeaders } from "./github"
import { parseUploadUrl, getUploadBuffer } from "./uploads"

const DEFAULT_TIMEOUT_MS = 30_000
const DEFAULT_WEIGHT = 6
const MAX_OUTPUT_LENGTH = 2_500
const MAX_COMMAND_LENGTH = 500
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024 // 50 Mo — une soumission ne devrait jamais dépasser

const DANGEROUS_PATTERNS = [
  /\n/,
  /;|&|\||`|\$\(|\$\{|\$\[|<|>|~|\\/,
  /\bsudo\b|\bsu\s+-|\brm\s+-[a-zA-Z]*\s+\/(?:\s|$)|\bmkfs\b|\bdd\b/i,
  /\bcurl\b|\bwget\b|\bnc\b|\bnetcat\b|\bnmap\b|\bssh\b/i,
  /\bbash\s+-i\b|\bsh\s+-i\b/,
]

export function validateMoulinetteCommand(command: string): { ok: true } | { ok: false; reason: string } {
  const trimmed = command.trim()
  if (!trimmed) return { ok: false, reason: "Commande vide." }
  if (trimmed.length > MAX_COMMAND_LENGTH) return { ok: false, reason: "Commande trop longue." }
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { ok: false, reason: `Caractères / mots interdits détectés dans la commande.` }
    }
  }
  return { ok: true }
}

export type SandboxEvent =
  | { type: "SCRIPT_START"; script: string }
  | { type: "SCRIPT_RESULT"; script: string; success: boolean; output: string; weight: number; durationMs: number }
  | { type: "LOG"; message: string }

type EventHandler = (event: SandboxEvent) => void

export type SandboxScript = {
  name: string
  command: string
  weight?: number
  timeoutMs?: number
  image?: string
  env?: Record<string, string>
  stopOnFail?: boolean
}

export type SandboxScriptResult = {
  name: string
  command: string
  passed: boolean
  output: string
  exitCode: number | null
  weight: number
  durationMs: number
}

type ExecutionSource = { githubUrl?: string | null; fileUrl?: string | null }

export type SandboxExecutionOptions = ExecutionSource & {
  scripts: SandboxScript[]
  onEvent?: EventHandler
}

export async function executeSandboxScripts({ githubUrl, fileUrl, scripts, onEvent }: SandboxExecutionOptions): Promise<SandboxScriptResult[]> {
  if (!scripts.length) return []

  if (!githubUrl && !fileUrl) {
    throw new Error("Aucun livrable fourni pour exécuter les scripts de correction.")
  }

  // Même logique que les checks de guided projects : quand l'API est conteneurisée,
  // le daemon est celui de l'hôte — le workspace doit vivre sous la racine partagée.
  const workspaceRoot = await mkdtemp(join(process.env.MOULINETTE_WORKSPACE_ROOT ?? tmpdir(), "los-moulinette-"))
  let projectDir = workspaceRoot

  try {
    projectDir = await prepareWorkspace({ workspaceRoot, githubUrl, fileUrl })

    const results: SandboxScriptResult[] = []
    for (const script of scripts) {
      onEvent?.({ type: "SCRIPT_START", script: script.name })
      const result = await runScriptInSandbox(projectDir, script)
      results.push(result)
      onEvent?.({ type: "SCRIPT_RESULT", script: script.name, success: result.passed, output: result.output, weight: result.weight, durationMs: result.durationMs })

      if (!result.passed && script.stopOnFail !== false) {
        break
      }
    }

    return results
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true })
  }
}

async function prepareWorkspace({
  workspaceRoot,
  githubUrl,
  fileUrl,
}: {
  workspaceRoot: string
  githubUrl?: string | null
  fileUrl?: string | null
}): Promise<string> {
  if (githubUrl) {
    return downloadGithubProject(githubUrl, workspaceRoot)
  }
  if (fileUrl) {
    // Défense en profondeur : la route valide déjà, mais tout appelant interne
    // doit respecter la whitelist anti-SSRF.
    if (!isAllowedFileUrl(fileUrl)) {
      throw new Error("URL de livrable non autorisée.")
    }
    return downloadArchive(fileUrl, workspaceRoot)
  }
  throw new Error("Aucun livrable fourni pour la correction.")
}

// Whitelist anti-SSRF : fileUrl ne peut pointer que vers nos propres uploads
// (route API /api/uploads/file/… ou — legacy — le bucket S3/R2 configuré).
export function isAllowedFileUrl(url: string): boolean {
  try {
    // Route API authentifiée — reconnue indépendamment de l'origine configurée.
    if (parseUploadUrl(url)) return true
    const parsed = new URL(url)
    if (!["http:", "https:"].includes(parsed.protocol)) return false
    const allowedBases = [
      process.env.APP_URL,
      process.env.BACKEND_URL,
      process.env.S3_PUBLIC_URL,
      process.env.R2_PUBLIC_URL,
      process.env.S3_ENDPOINT,
      process.env.R2_ENDPOINT,
    ].filter(Boolean) as string[]
    return allowedBases.some((base) => {
      try {
        const b = new URL(base)
        return parsed.origin === b.origin && parsed.pathname.startsWith(b.pathname.replace(/\/$/, "") + "/")
      } catch {
        return false
      }
    })
  } catch {
    return false
  }
}

async function downloadGithubProject(githubUrl: string, workspaceRoot: string): Promise<string> {
  const parsed = parseGithubUrl(githubUrl)
  if (!parsed) {
    throw new Error("URL GitHub invalide")
  }

  const branch = parsed.ref ?? (await fetchDefaultBranch(parsed.owner, parsed.repo)) ?? "main"
  const archiveUrl = `https://codeload.github.com/${parsed.owner}/${parsed.repo}/zip/refs/heads/${branch}`
  return downloadArchive(archiveUrl, workspaceRoot)
}

// Une entrée zip est sûre si elle ne sort pas du répertoire cible (zip-slip).
function isSafeZipEntry(entryName: string): boolean {
  const normalized = entryName.replace(/\\/g, "/")
  return !normalized.startsWith("/") && !normalized.split("/").includes("..")
}

async function downloadArchive(archiveUrl: string, workspaceRoot: string): Promise<string> {
  // Upload de la plateforme → lecture directe du stockage (la route est
  // authentifiée ; un fetch HTTP échouerait sans token).
  const uploadRef = parseUploadUrl(archiveUrl)
  let buffer: Buffer
  if (uploadRef) {
    const stored = await getUploadBuffer(uploadRef.ownerId, uploadRef.filename)
    if (!stored) throw new Error("Fichier introuvable dans le stockage.")
    buffer = stored.buffer
  } else {
    const res = await fetchWithRetry(
      archiveUrl,
      {
        headers: githubApiHeaders(),
        signal: AbortSignal.timeout(20_000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    if (!res.ok) {
      throw new Error(`Téléchargement impossible (${res.status})`)
    }

    // Cap de taille : Content-Length si présent + vérification du buffer réel.
    const contentLength = Number(res.headers.get("content-length") ?? 0)
    if (contentLength > MAX_ARCHIVE_BYTES) {
      throw new Error(`Archive trop volumineuse (${Math.round(contentLength / 1024 / 1024)} Mo > ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo)`)
    }
    buffer = Buffer.from(await res.arrayBuffer())
  }

  if (buffer.length > MAX_ARCHIVE_BYTES) {
    throw new Error(`Archive trop volumineuse (${Math.round(buffer.length / 1024 / 1024)} Mo > ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo)`)
  }

  try {
    const zip = new AdmZip(buffer)
    const entries = zip.getEntries()
    // Anti zip-bomb : limite le nombre d'entrées et la taille décompressée totale.
    const MAX_ENTRIES = 5000
    const MAX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024
    const totalSize = entries.reduce((sum, e) => sum + (e.header?.size ?? 0), 0)
    if (entries.length > MAX_ENTRIES || totalSize > MAX_UNCOMPRESSED_BYTES) {
      throw new Error("Archive refusée : trop de fichiers ou taille décompressée excessive")
    }
    const rootFolder = entries
      .map((entry) => entry.entryName.split("/")[0])
      .find((name) => Boolean(name))

    // Extraction entrée par entrée en sautant les chemins dangereux (zip-slip).
    for (const entry of entries) {
      if (!isSafeZipEntry(entry.entryName)) continue
      zip.extractEntryTo(entry, workspaceRoot, true, true)
    }

    const projectDir = rootFolder ? join(workspaceRoot, rootFolder) : workspaceRoot
    return realpath(projectDir)
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Archive refusée")) throw err
    const fallbackPath = join(workspaceRoot, "submission")
    await writeFile(fallbackPath, buffer)
    return realpath(workspaceRoot)
  }
}

async function fetchDefaultBranch(owner: string, repo: string): Promise<string | null> {
  try {
    const res = await fetchWithRetry(
      `https://api.github.com/repos/${owner}/${repo}`,
      {
        headers: githubApiHeaders(),
        signal: AbortSignal.timeout(5_000),
      },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    if (!res.ok) return null
    const data = (await res.json()) as { default_branch?: string }
    return typeof data.default_branch === "string" ? data.default_branch : null
  } catch {
    return null
  }
}

// Vérifie qu'une archive soumise via fileUrl est téléchargeable et non vide —
// structural check équivalent aux vérifications GitHub. Ne télécharge pas deux fois :
// le contenu est inspecté ici (nombre d'entrées zip / taille du fichier).
// Le buffer est retourné pour permettre l'extraction de texte (PDF/DOCX) sans re-fetch.
export async function verifyArchiveUrl(fileUrl: string): Promise<{ ok: boolean; detail: string; buffer?: Buffer }> {
  if (!isAllowedFileUrl(fileUrl)) {
    return { ok: false, detail: "URL non autorisée — seuls les fichiers uploadés via la plateforme sont acceptés." }
  }
  try {
    // Upload de la plateforme : lecture directe du stockage — pas de fetch HTTP
    // (pas de dépendance à l'auth de la route, pas de surface SSRF).
    const uploadRef = parseUploadUrl(fileUrl)
    if (uploadRef) {
      const stored = await getUploadBuffer(uploadRef.ownerId, uploadRef.filename)
      if (!stored) return { ok: false, detail: "Fichier introuvable dans le stockage." }
      const buffer = stored.buffer
      if (buffer.length === 0) return { ok: false, detail: "Fichier vide." }
      if (buffer.length > MAX_ARCHIVE_BYTES) {
        return { ok: false, detail: `Fichier trop volumineux (> ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo).` }
      }
      return { ok: true, detail: `Fichier reçu (${Math.round(buffer.length / 1024)} Ko).`, buffer }
    }

    const res = await fetchWithRetry(
      fileUrl,
      { headers: { "User-Agent": "learning-os-moulinette" }, signal: AbortSignal.timeout(20_000) },
      { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
    )
    if (!res.ok) return { ok: false, detail: `Fichier inaccessible (${res.status}).` }
    const contentLength = Number(res.headers.get("content-length") ?? 0)
    if (contentLength > MAX_ARCHIVE_BYTES) {
      return { ok: false, detail: `Archive trop volumineuse (> ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo).` }
    }
    const buffer = Buffer.from(await res.arrayBuffer())
    if (buffer.length === 0) return { ok: false, detail: "Fichier vide." }
    if (buffer.length > MAX_ARCHIVE_BYTES) {
      return { ok: false, detail: `Archive trop volumineuse (> ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo).` }
    }
    try {
      const zip = new AdmZip(buffer)
      const safeEntries = zip.getEntries().filter((e) => isSafeZipEntry(e.entryName) && !e.isDirectory)
      if (safeEntries.length === 0) return { ok: false, detail: "Archive vide ou sans fichier exploitable." }
      return { ok: true, detail: `Archive valide — ${safeEntries.length} fichier(s).`, buffer }
    } catch {
      return { ok: true, detail: `Fichier reçu (${Math.round(buffer.length / 1024)} Ko).`, buffer }
    }
  } catch (err) {
    return { ok: false, detail: `Téléchargement impossible : ${err instanceof Error ? err.message : "erreur"}` }
  }
}

function buildSandboxEnv(): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    USER: process.env.USER,
    NODE_ENV: process.env.NODE_ENV,
    LANG: process.env.LANG,
    // Le client docker CLI doit savoir où joindre le daemon (proxy TCP filtrant en prod).
    // Ce n'est pas un secret — et cette variable n'est jamais passée DANS le sandbox
    // (buildDockerArgs ne forwarde aucune env au conteneur).
    DOCKER_HOST: process.env.DOCKER_HOST,
  }
}

async function runScriptInSandbox(projectDir: string, script: SandboxScript): Promise<SandboxScriptResult> {
  const cwd = await realpath(projectDir)
  const weight = script.weight ?? DEFAULT_WEIGHT
  const timeoutMs = script.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const start = performance.now()

  const validation = validateMoulinetteCommand(script.command)
  if (!validation.ok) {
    return {
      name: script.name,
      command: script.command,
      passed: false,
      output: validation.reason,
      exitCode: null,
      weight,
      durationMs: 0,
    }
  }

  // SÉCURITÉ : le code du repo learner peut exécuter du code arbitraire via les
  // scripts lifecycle (npm install/test, make…). Sur l'hôte, un script malveillant
  // lirait /proc/<pid>/environ → secrets (DATABASE_URL, JWT_SECRET, Stripe).
  // Règle : jamais d'exécution hôte sans MOULINETTE_ALLOW_HOST_EXEC=true — y
  // compris quand MOULINETTE_USE_DOCKER=false (ce flag signifie "pas de Docker",
  // pas "exécuter sur l'hôte").
  if (!shouldUseDocker() && !allowHostExec()) {
    return {
      name: script.name,
      command: script.command,
      passed: false,
      output: "Sandbox indisponible — script ignoré (Docker requis, ou MOULINETTE_ALLOW_HOST_EXEC=true en dev).",
      exitCode: null,
      weight,
      durationMs: Math.round(performance.now() - start),
    }
  }

  const useDocker = shouldUseDocker()
  const dockerImage = script.image ?? process.env.MOULINETTE_SANDBOX_IMAGE ?? "node:20-alpine"
  const containerName = useDocker ? `los-mo-${randomUUID().slice(0, 8)}` : undefined

  const args = useDocker
    ? buildDockerArgs({ cwd, image: dockerImage, command: script.command, name: containerName! })
    : ["-c", script.command]
  const command = useDocker ? "docker" : "bash"
  const env = useDocker ? buildSandboxEnv() : { ...buildSandboxEnv(), ...script.env }

  let stdout = ""
  let stderr = ""
  let exitCode: number | null = null

  try {
    const result = await runProcess(command, args, {
      cwd: useDocker ? undefined : cwd,
      env,
      timeoutMs,
      // Le code du repo peut lancer des sous-process — on tue le groupe entier
      // (bash) ou le conteneur (docker) plutôt que le shell/client seul.
      killTree: useDocker
        ? () => { spawn("docker", ["kill", containerName!], { stdio: "ignore" }).unref() }
        : undefined,
    })
    stdout = result.stdout
    stderr = result.stderr
    exitCode = result.exitCode
  } catch (err) {
    if (useDocker && isDockerMissing(err)) {
      // SÉCURITÉ : exécuter le code learner sur l'hôte est un risque — n'autorisé
      // qu'avec MOULINETTE_ALLOW_HOST_EXEC=true (dev/local uniquement).
      if (allowHostExec()) {
        return runScriptInSandboxWithoutDocker(cwd, script)
      }
      return {
        name: script.name,
        command: script.command,
        passed: false,
        output: "Sandbox Docker indisponible — script ignoré (configurer Docker ou MOULINETTE_ALLOW_HOST_EXEC).",
        exitCode: null,
        weight,
        durationMs: Math.round(performance.now() - start),
      }
    }
    stderr = err instanceof Error ? err.message : String(err)
  }

  const passed = exitCode === 0
  const output = formatOutput(stdout, stderr)
  return {
    name: script.name,
    command: script.command,
    passed,
    output,
    exitCode,
    weight,
    durationMs: Math.round(performance.now() - start),
  }
}

async function runScriptInSandboxWithoutDocker(projectDir: string, script: SandboxScript): Promise<SandboxScriptResult> {
  const timeoutMs = script.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const start = performance.now()
  const result = await runProcess("bash", ["-c", script.command], {
    cwd: projectDir,
    env: { ...buildSandboxEnv(), ...script.env },
    timeoutMs,
  })

  const passed = result.exitCode === 0
  return {
    name: script.name,
    command: script.command,
    passed,
    output: formatOutput(result.stdout, result.stderr),
    exitCode: result.exitCode,
    weight: script.weight ?? DEFAULT_WEIGHT,
    durationMs: Math.round(performance.now() - start),
  }
}

function buildDockerArgs({ cwd, image, command, name }: { cwd: string; image: string; command: string; name: string }): string[] {
  return [
    "run",
    "--rm",
    "--name",
    name,
    "--network",
    "none",
    "--cpus",
    "1",
    "-m",
    "512m",
    "--pids-limit",
    "256",
    // Durcissement : aucune capability Linux, pas d'escalade via setuid.
    "--cap-drop",
    "ALL",
    "--security-opt",
    "no-new-privileges",
    "-v",
    `${cwd}:/workspace:rw`,
    "-w",
    "/workspace",
    image,
    "sh",
    "-c",
    command,
  ]
}

type RunProcessOptions = { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs: number; killTree?: () => void }

async function runProcess(command: string, args: string[], options: RunProcessOptions) {
  return new Promise<{ stdout: string; stderr: string; exitCode: number | null }>((resolve, reject) => {
    // detached: le process forme son propre groupe → on peut tuer tout l'arbre
    // (npm test, etc.) au timeout, pas seulement le shell parent.
    const detached = !options.killTree
    const proc = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ["ignore", "pipe", "pipe"],
      detached,
    })

    let stdout = ""
    let stderr = ""
    let finished = false

    const timeout = setTimeout(() => {
      if (!finished) {
        if (options.killTree) {
          options.killTree()
        } else if (proc.pid) {
          try {
            process.kill(-proc.pid, "SIGKILL")
          } catch {
            proc.kill("SIGKILL")
          }
        } else {
          proc.kill("SIGKILL")
        }
        reject(new Error(`Timeout après ${options.timeoutMs}ms`))
      }
    }, options.timeoutMs)

    proc.stdout?.on("data", (chunk) => {
      stdout += chunk.toString()
    })
    proc.stderr?.on("data", (chunk) => {
      stderr += chunk.toString()
    })

    proc.on("error", (error) => {
      clearTimeout(timeout)
      if (!finished) {
        finished = true
        reject(error)
      }
    })

    proc.on("close", (code) => {
      clearTimeout(timeout)
      if (!finished) {
        finished = true
        resolve({ stdout, stderr, exitCode: code })
      }
    })
  })
}

function shouldUseDocker(): boolean {
  if (process.env.MOULINETTE_USE_DOCKER === "false") return false
  return true
}

// Exécution des commandes sur l'hôte (sans Docker) — opt-in explicite car le
// code soumis s'exécute alors avec les permissions du serveur API.
function allowHostExec(): boolean {
  return process.env.MOULINETTE_ALLOW_HOST_EXEC === "true"
}

function isDockerMissing(err: unknown): boolean {
  if (err instanceof Error && "code" in err) {
    const code = (err as NodeJS.ErrnoException).code
    return code === "ENOENT"
  }
  return false
}

function formatOutput(stdout: string, stderr: string): string {
  const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n\n")
  if (!combined) return "Exécution terminée."
  return combined.length > MAX_OUTPUT_LENGTH ? `${combined.slice(0, MAX_OUTPUT_LENGTH)}…` : combined
}

function parseGithubUrl(url: string): { owner: string; repo: string; ref?: string } | null {
  try {
    const normalized = new URL(url)
    if (!normalized.hostname.includes("github.com")) return null
    const parts = normalized.pathname.split("/").filter(Boolean)
    if (parts.length < 2) return null
    const [owner, repoRaw, maybeTree, maybeRef] = parts
    const repo = repoRaw.replace(/\.git$/, "")
    if (maybeTree === "tree" && maybeRef) {
      return { owner, repo, ref: maybeRef }
    }
    return { owner, repo }
  } catch {
    return null
  }
}

// Exécute les scripts dans un dossier déjà préparé (ex. workspace de guided project
// matérialisé par le client). Ne supprime pas le dossier : le caller en est propriétaire.
// a+rX récursif : le workspace appartient à l'uid de l'API (non-root, 1000) avec des
// permissions de mkdtemp (0700). Or le sandbox docker tourne en root SANS capabilities
// (--cap-drop ALL retire CAP_DAC_OVERRIDE) — il ne pourrait pas lire les fichiers de
// l'apprenant. On rend donc le workspace lisible/traversable par tous avant exécution.
async function makeWorldReadable(dir: string): Promise<void> {
  await chmod(dir, 0o755).catch(() => {})
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      await makeWorldReadable(full)
    } else if (entry.isFile()) {
      await chmod(full, 0o644).catch(() => {})
    }
  }
}

// Le workspace mkdtemp est créé en 0700 — et pour la moulinette de soumissions le
// projet peut être un SOUS-dossier du workspace (racine de zip) : tous les ancêtres
// jusqu'à la racine partagée doivent être traversables par le sandbox.
async function makeTraversable(projectDir: string): Promise<void> {
  const base = await realpath(process.env.MOULINETTE_WORKSPACE_ROOT ?? tmpdir()).catch(() => null)
  let current = await realpath(projectDir).catch(() => projectDir)
  while (base && current.startsWith(base) && current !== base) {
    await chmod(current, 0o755).catch(() => {})
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
}

export async function executeScriptsInPreparedDir(
  projectDir: string,
  scripts: SandboxScript[],
  onEvent?: EventHandler
): Promise<SandboxScriptResult[]> {
  await makeTraversable(projectDir)
  await makeWorldReadable(projectDir)
  const results: SandboxScriptResult[] = []
  for (const script of scripts) {
    onEvent?.({ type: "SCRIPT_START", script: script.name })
    const result = await runScriptInSandbox(projectDir, script)
    results.push(result)
    onEvent?.({ type: "SCRIPT_RESULT", script: script.name, success: result.passed, output: result.output, weight: result.weight, durationMs: result.durationMs })

    if (!result.passed && script.stopOnFail !== false) {
      break
    }
  }
  return results
}
