import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawn } from "node:child_process"
import { performance } from "node:perf_hooks"
import AdmZip from "adm-zip"
import { fetchWithRetry } from "./fetch-retry"

const DEFAULT_TIMEOUT_MS = 30_000
const DEFAULT_WEIGHT = 6
const MAX_OUTPUT_LENGTH = 2_500
const MAX_COMMAND_LENGTH = 500
const MAX_ARCHIVE_BYTES = 50 * 1024 * 1024
const MAX_ZIP_ENTRIES = 5_000
const MAX_ZIP_UNCOMPRESSED_BYTES = 250 * 1024 * 1024

const DANGEROUS_PATTERNS = [
  /\n/,
  /;|&|\||`|\$\(|\$\{|\$\[|<|>|~|\\/,
  /\bsudo\b|\bsu\s+-|\brm\s+-[a-zA-Z]*\s+\/(?:\s|$)|\bmkfs\b|\bdd\b/i,
  /\bcurl\b|\bwget\b|\bnc\b|\bnetcat\b|\bnmap\b|\bssh\b/i,
  /\bbash\s+-i\b|\bsh\s+-i\b/,
]

function validateMoulinetteCommand(command: string): { ok: true } | { ok: false; reason: string } {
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

  const workspaceRoot = await mkdtemp(join(tmpdir(), "los-moulinette-"))
  let projectDir = workspaceRoot

  try {
    projectDir = await prepareWorkspace({ workspaceRoot, githubUrl, fileUrl })
    return await executeScriptsInPreparedDir(projectDir, scripts, onEvent)
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true })
  }
}

// Exécute les scripts dans un dossier déjà préparé (ex. workspace de guided project
// matérialisé par le client). Ne supprime pas le dossier : le caller en est propriétaire.
export async function executeScriptsInPreparedDir(
  projectDir: string,
  scripts: SandboxScript[],
  onEvent?: EventHandler
): Promise<SandboxScriptResult[]> {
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
    return downloadArchive(fileUrl, workspaceRoot)
  }
  throw new Error("Aucun livrable fourni pour la correction.")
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

async function downloadArchive(archiveUrl: string, workspaceRoot: string): Promise<string> {
  const res = await fetchWithRetry(
    archiveUrl,
    {
      headers: { "User-Agent": "learning-os-moulinette" },
      signal: AbortSignal.timeout(20_000),
    },
    { retries: 2, shouldRetry: (r) => r.status === 429 || r.status >= 500 }
  )
  if (!res.ok) {
    throw new Error(`Téléchargement impossible (${res.status})`)
  }

  const contentLength = Number(res.headers.get("content-length") ?? 0)
  if (contentLength > MAX_ARCHIVE_BYTES) {
    throw new Error(`Archive trop volumineuse (${Math.round(contentLength / 1024 / 1024)} Mo, max ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo)`)
  }

  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length > MAX_ARCHIVE_BYTES) {
    throw new Error(`Archive trop volumineuse (max ${MAX_ARCHIVE_BYTES / 1024 / 1024} Mo)`)
  }

  try {
    const zip = new AdmZip(buffer)
    const entries = zip.getEntries()
    if (entries.length > MAX_ZIP_ENTRIES) {
      throw new Error(`Archive invalide : trop d'entrées (${entries.length})`)
    }
    let totalUncompressed = 0
    for (const entry of entries) {
      const name = entry.entryName
      if (name.includes("..") || name.startsWith("/") || /^[a-zA-Z]:/.test(name)) {
        throw new Error(`Archive invalide : chemin dangereux détecté (${name.slice(0, 80)})`)
      }
      totalUncompressed += entry.header.size
      if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
        throw new Error("Archive invalide : taille décompressée excessive")
      }
    }

    zip.extractAllTo(workspaceRoot, true)

    const rootFolder = entries
      .map((entry) => entry.entryName.split("/")[0])
      .find((name) => Boolean(name))

    const projectDir = rootFolder ? join(workspaceRoot, rootFolder) : workspaceRoot
    return realpath(projectDir)
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("Archive")) throw err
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
        headers: { "User-Agent": "learning-os-moulinette" },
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

function buildSandboxEnv(): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    USER: process.env.USER,
    NODE_ENV: process.env.NODE_ENV,
    LANG: process.env.LANG,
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

  const useDocker = shouldUseDocker()
  const dockerImage = script.image ?? process.env.MOULINETTE_SANDBOX_IMAGE ?? "node:20-alpine"

  if (!useDocker && !hostExecutionAllowed()) {
    return hostExecutionRefusedResult(script, weight, start)
  }

  const args = useDocker ? buildDockerArgs({ cwd, image: dockerImage, command: script.command }) : ["-lc", script.command]
  const command = useDocker ? "docker" : "bash"
  const env = useDocker ? buildSandboxEnv() : { ...buildSandboxEnv(), ...script.env }

  let stdout = ""
  let stderr = ""
  let exitCode: number | null = null

  try {
    const result = await runProcess(command, args, { cwd: useDocker ? undefined : cwd, env, timeoutMs })
    stdout = result.stdout
    stderr = result.stderr
    exitCode = result.exitCode
  } catch (err) {
    if (useDocker && isDockerMissing(err)) {
      if (!hostExecutionAllowed()) {
        return hostExecutionRefusedResult(script, weight, start)
      }
      return runScriptInSandboxWithoutDocker(cwd, script)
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
  const result = await runProcess("bash", ["-lc", script.command], {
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

function hostExecutionAllowed(): boolean {
  if (process.env.MOULINETTE_ALLOW_HOST_EXECUTION === "true") return true
  return process.env.NODE_ENV !== "production" && process.env.MOULINETTE_USE_DOCKER === "false"
}

function hostExecutionRefusedResult(script: SandboxScript, weight: number, start: number): SandboxScriptResult {
  return {
    name: script.name,
    command: script.command,
    passed: false,
    output:
      "Correction impossible : l'exécution hors conteneur Docker est refusée sur cet environnement. " +
      "Docker doit être disponible pour la moulinette (isolation du code apprenant). " +
      "En dernier recours, MOULINETTE_ALLOW_HOST_EXECUTION=true lève ce blocage au prix d'un risque RCE sur le serveur.",
    exitCode: null,
    weight,
    durationMs: Math.round(performance.now() - start),
  }
}

function buildDockerArgs({ cwd, image, command }: { cwd: string; image: string; command: string }): string[] {
  return [
    "run",
    "--rm",
    "--network",
    "none",
    "--cpus",
    "1",
    "-m",
    "512m",
    "--pids-limit",
    "256",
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

type RunProcessOptions = { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs: number }

async function runProcess(command: string, args: string[], options: RunProcessOptions) {
  return new Promise<{ stdout: string; stderr: string; exitCode: number | null }>((resolve, reject) => {
    const proc = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: ["ignore", "pipe", "pipe"],
    })

    let stdout = ""
    let stderr = ""
    let finished = false

    const timeout = setTimeout(() => {
      if (!finished) {
        proc.kill("SIGKILL")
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
