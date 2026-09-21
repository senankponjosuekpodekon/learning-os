"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeSandboxScripts = executeSandboxScripts;
const promises_1 = require("node:fs/promises");
const node_os_1 = require("node:os");
const node_path_1 = require("node:path");
const node_child_process_1 = require("node:child_process");
const node_perf_hooks_1 = require("node:perf_hooks");
const adm_zip_1 = __importDefault(require("adm-zip"));
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_WEIGHT = 6;
const MAX_OUTPUT_LENGTH = 2_500;
async function executeSandboxScripts({ githubUrl, fileUrl, scripts, onEvent }) {
    if (!scripts.length)
        return [];
    if (!githubUrl && !fileUrl) {
        throw new Error("Aucun livrable fourni pour exécuter les scripts de correction.");
    }
    const workspaceRoot = await (0, promises_1.mkdtemp)((0, node_path_1.join)((0, node_os_1.tmpdir)(), "los-moulinette-"));
    let projectDir = workspaceRoot;
    try {
        projectDir = await prepareWorkspace({ workspaceRoot, githubUrl, fileUrl });
        const results = [];
        for (const script of scripts) {
            onEvent?.({ type: "SCRIPT_START", script: script.name });
            const result = await runScriptInSandbox(projectDir, script);
            results.push(result);
            onEvent?.({ type: "SCRIPT_RESULT", script: script.name, success: result.passed, output: result.output, weight: result.weight, durationMs: result.durationMs });
            if (!result.passed && script.stopOnFail !== false) {
                break;
            }
        }
        return results;
    }
    finally {
        await (0, promises_1.rm)(workspaceRoot, { recursive: true, force: true });
    }
}
async function prepareWorkspace({ workspaceRoot, githubUrl, fileUrl, }) {
    if (githubUrl) {
        return downloadGithubProject(githubUrl, workspaceRoot);
    }
    if (fileUrl) {
        return downloadArchive(fileUrl, workspaceRoot);
    }
    throw new Error("Aucun livrable fourni pour la correction.");
}
async function downloadGithubProject(githubUrl, workspaceRoot) {
    const parsed = parseGithubUrl(githubUrl);
    if (!parsed) {
        throw new Error("URL GitHub invalide");
    }
    const branch = parsed.ref ?? (await fetchDefaultBranch(parsed.owner, parsed.repo)) ?? "main";
    const archiveUrl = `https://codeload.github.com/${parsed.owner}/${parsed.repo}/zip/refs/heads/${branch}`;
    return downloadArchive(archiveUrl, workspaceRoot);
}
async function downloadArchive(archiveUrl, workspaceRoot) {
    const res = await fetch(archiveUrl, {
        headers: { "User-Agent": "learning-os-moulinette" },
        signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
        throw new Error(`Téléchargement impossible (${res.status})`);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    try {
        const zip = new adm_zip_1.default(buffer);
        zip.extractAllTo(workspaceRoot, true);
        const entries = zip.getEntries();
        const rootFolder = entries
            .map((entry) => entry.entryName.split("/")[0])
            .find((name) => Boolean(name));
        const projectDir = rootFolder ? (0, node_path_1.join)(workspaceRoot, rootFolder) : workspaceRoot;
        return (0, promises_1.realpath)(projectDir);
    }
    catch {
        const fallbackPath = (0, node_path_1.join)(workspaceRoot, "submission");
        await (0, promises_1.writeFile)(fallbackPath, buffer);
        return (0, promises_1.realpath)(workspaceRoot);
    }
}
async function fetchDefaultBranch(owner, repo) {
    try {
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
            headers: { "User-Agent": "learning-os-moulinette" },
            signal: AbortSignal.timeout(5_000),
        });
        if (!res.ok)
            return null;
        const data = (await res.json());
        return typeof data.default_branch === "string" ? data.default_branch : null;
    }
    catch {
        return null;
    }
}
async function runScriptInSandbox(projectDir, script) {
    const cwd = await (0, promises_1.realpath)(projectDir);
    const weight = script.weight ?? DEFAULT_WEIGHT;
    const timeoutMs = script.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const start = node_perf_hooks_1.performance.now();
    const useDocker = shouldUseDocker();
    const dockerImage = script.image ?? process.env.MOULINETTE_SANDBOX_IMAGE ?? "node:20-alpine";
    const args = useDocker ? buildDockerArgs({ cwd, image: dockerImage, command: script.command }) : ["-lc", script.command];
    const command = useDocker ? "docker" : "bash";
    const env = useDocker ? process.env : { ...process.env, ...script.env };
    let stdout = "";
    let stderr = "";
    let exitCode = null;
    try {
        const result = await runProcess(command, args, { cwd: useDocker ? undefined : cwd, env, timeoutMs });
        stdout = result.stdout;
        stderr = result.stderr;
        exitCode = result.exitCode;
    }
    catch (err) {
        if (useDocker && isDockerMissing(err)) {
            return runScriptInSandboxWithoutDocker(cwd, script);
        }
        stderr = err instanceof Error ? err.message : String(err);
    }
    const passed = exitCode === 0;
    const output = formatOutput(stdout, stderr);
    return {
        name: script.name,
        command: script.command,
        passed,
        output,
        exitCode,
        weight,
        durationMs: Math.round(node_perf_hooks_1.performance.now() - start),
    };
}
async function runScriptInSandboxWithoutDocker(projectDir, script) {
    const timeoutMs = script.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const start = node_perf_hooks_1.performance.now();
    const result = await runProcess("bash", ["-lc", script.command], {
        cwd: projectDir,
        env: { ...process.env, ...script.env },
        timeoutMs,
    });
    const passed = result.exitCode === 0;
    return {
        name: script.name,
        command: script.command,
        passed,
        output: formatOutput(result.stdout, result.stderr),
        exitCode: result.exitCode,
        weight: script.weight ?? DEFAULT_WEIGHT,
        durationMs: Math.round(node_perf_hooks_1.performance.now() - start),
    };
}
function buildDockerArgs({ cwd, image, command }) {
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
        "-v",
        `${cwd}:/workspace:rw`,
        "-w",
        "/workspace",
        image,
        "sh",
        "-c",
        command,
    ];
}
async function runProcess(command, args, options) {
    return new Promise((resolve, reject) => {
        const proc = (0, node_child_process_1.spawn)(command, args, {
            cwd: options.cwd,
            env: options.env,
            stdio: ["ignore", "pipe", "pipe"],
        });
        let stdout = "";
        let stderr = "";
        let finished = false;
        const timeout = setTimeout(() => {
            if (!finished) {
                proc.kill("SIGKILL");
                reject(new Error(`Timeout après ${options.timeoutMs}ms`));
            }
        }, options.timeoutMs);
        proc.stdout?.on("data", (chunk) => {
            stdout += chunk.toString();
        });
        proc.stderr?.on("data", (chunk) => {
            stderr += chunk.toString();
        });
        proc.on("error", (error) => {
            clearTimeout(timeout);
            if (!finished) {
                finished = true;
                reject(error);
            }
        });
        proc.on("close", (code) => {
            clearTimeout(timeout);
            if (!finished) {
                finished = true;
                resolve({ stdout, stderr, exitCode: code });
            }
        });
    });
}
function shouldUseDocker() {
    if (process.env.MOULINETTE_USE_DOCKER === "false")
        return false;
    return true;
}
function isDockerMissing(err) {
    if (err instanceof Error && "code" in err) {
        const code = err.code;
        return code === "ENOENT";
    }
    return false;
}
function formatOutput(stdout, stderr) {
    const combined = [stdout.trim(), stderr.trim()].filter(Boolean).join("\n\n");
    if (!combined)
        return "Exécution terminée.";
    return combined.length > MAX_OUTPUT_LENGTH ? `${combined.slice(0, MAX_OUTPUT_LENGTH)}…` : combined;
}
function parseGithubUrl(url) {
    try {
        const normalized = new URL(url);
        if (!normalized.hostname.includes("github.com"))
            return null;
        const parts = normalized.pathname.split("/").filter(Boolean);
        if (parts.length < 2)
            return null;
        const [owner, repoRaw, maybeTree, maybeRef] = parts;
        const repo = repoRaw.replace(/\.git$/, "");
        if (maybeTree === "tree" && maybeRef) {
            return { owner, repo, ref: maybeRef };
        }
        return { owner, repo };
    }
    catch {
        return null;
    }
}
