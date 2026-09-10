"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const moulinette_1 = require("../lib/moulinette");
const router = (0, express_1.Router)();
const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b";
const DEADLINE_HOUR = 22;
const DEADLINE_MINUTE = 42;
const SCRIPT_WEIGHT_FALLBACK = 6;
const createSchema = zod_1.z.object({
    moduleId: zod_1.z.string().min(1),
    githubUrl: zod_1.z.string().nullable().default(null),
    fileUrl: zod_1.z.string().nullable().default(null),
});
router.post("/create", auth_1.authMiddleware, async (req, res) => {
    try {
        const parsed = createSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const { moduleId, githubUrl, fileUrl } = parsed.data;
        const moduleData = await db_1.db.module.findUnique({
            where: { id: moduleId },
            include: {
                exams: { take: 1 },
                exercises: { orderBy: { order: "asc" } },
                levelRef: {
                    include: {
                        track: true,
                        modules: { where: { isPublished: true }, orderBy: { order: "asc" } },
                    },
                },
            },
        });
        if (!moduleData) {
            res.status(404).json({ error: "Module introuvable." });
            return;
        }
        const enrollment = await db_1.db.enrollment.findFirst({
            where: { userId: req.user?.userId, isActive: true },
            include: { track: true, gpa: true, seriousnessScore: true },
        });
        const progress = enrollment
            ? await db_1.db.moduleProgress.findUnique({
                where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
            })
            : null;
        if (progress?.status === "LOCKED") {
            res.status(403).json({ error: "Module verrouillé." });
            return;
        }
        // ── Créer la soumission ────────────────────────────────────────────────────
        const submission = await db_1.db.submission.create({
            data: {
                userId: req.user.userId,
                moduleId,
                examId: moduleData.exams[0]?.id ?? null,
                githubUrl: githubUrl ?? null,
                fileUrl: fileUrl ?? null,
                status: "CORRECTING",
            },
        });
        // ── Lancer la Moulinette ──────────────────────────────────────────────────
        const results = await runMoulinette({
            githubUrl,
            fileUrl,
            module: { title: moduleData.title, description: moduleData.description, exercises: moduleData.exercises },
            exam: moduleData.exams[0] ?? null,
        });
        // ── Vérifier la deadline 22h42 ────────────────────────────────────────────
        const now = new Date();
        const deadlineMissed = isAfterDeadline(now, progress?.deadline);
        // ── Persister résultats soumission ────────────────────────────────────────
        await db_1.db.submission.update({
            where: { id: submission.id },
            data: {
                status: results.passed ? "PASSED" : "FAILED",
                score: results.score,
                scriptResults: results.scriptResults,
                feedback: results.aiReview ? { aiReview: results.aiReview } : undefined,
                correctedAt: new Date(),
            },
        });
        // ── Mettre à jour la progression apprenant ────────────────────────────────
        let updatedGpa = 0;
        if (progress && enrollment) {
            const newBestScore = Math.max(progress?.bestScore ?? 0, results.score);
            await db_1.db.moduleProgress.update({
                where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
                data: {
                    status: results.passed ? "COMPLETED" : "FAILED",
                    lastScore: results.score,
                    bestScore: newBestScore,
                    attempts: { increment: 1 },
                    completedAt: results.passed ? new Date() : null,
                },
            });
            updatedGpa = await recalculateGPA(enrollment.id);
            if (results.passed) {
                await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_PASS" : "PASS");
                await unlockNextModule(enrollment.id, moduleData);
            }
            else {
                await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_FAIL" : "FAIL");
            }
        }
        res.json({
            success: true,
            submissionId: submission.id,
            score: results.score,
            passed: results.passed,
            details: results.details,
            scriptResults: results.scriptResults,
            aiReview: results.aiReview,
            deadlineMissed,
            gpa: updatedGpa,
            message: results.passed
                ? deadlineMissed
                    ? `Module validé avec ${results.score}/20 — mais soumis après 22h42 (−5 pts sérieux).`
                    : `Module validé ! Score : ${results.score}/20. GPA mis à jour.`
                : `Score insuffisant (${results.score}/20). Corrige et re-soumets.`,
        });
    }
    catch (err) {
        logger_1.logger.error("[submissions] create failed", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Moulinette ───────────────────────────────────────────────────────────────
async function runMoulinette({ githubUrl, fileUrl, module, exam, }) {
    const checks = [];
    let scriptResults = [];
    const sandboxScripts = resolveSandboxScripts(exam?.gradingCriteria);
    // ── Check 1 : URL GitHub valide ──────────────────────────────────────────
    const urlCheck = checkGithubUrl(githubUrl);
    checks.push(urlCheck);
    if (!urlCheck.passed) {
        return { passed: false, score: 0, details: checks, scriptResults, aiReview: null };
    }
    // ── Check 2 : Repo accessible (HEAD request) ──────────────────────────────
    const repoCheck = await checkRepoAccessible(githubUrl);
    checks.push(repoCheck);
    // ── Check 3 : README présent via API GitHub ───────────────────────────────
    const readmeCheck = await checkFileExists(githubUrl, "README.md");
    checks.push(readmeCheck);
    // ── Check 4 : Contenu non vide (au moins 1 commit visible) ───────────────
    const contentCheck = await checkRepoHasContent(githubUrl);
    checks.push(contentCheck);
    if (repoCheck.passed && sandboxScripts.length > 0) {
        try {
            scriptResults = await (0, moulinette_1.executeSandboxScripts)({
                githubUrl: githubUrl ?? undefined,
                fileUrl: fileUrl ?? undefined,
                scripts: sandboxScripts,
            });
        }
        catch (err) {
            logger_1.logger.error("[moulinette] sandbox failed", { error: err instanceof Error ? err.message : String(err) });
            scriptResults = [
                {
                    name: "Exécution scripts",
                    command: "sandbox",
                    passed: false,
                    output: err instanceof Error ? err.message : String(err),
                    exitCode: null,
                    weight: 0,
                    durationMs: 0,
                },
            ];
        }
    }
    // ── Calcul score basé sur checks + scripts ────────────────────────────────
    const baseScore = checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0);
    const scriptScore = scriptResults.reduce((sum, s) => sum + (s.passed ? s.weight : 0), 0);
    const maxScore = exam?.maxScore ?? 20;
    const rawScore = Math.min(maxScore, Math.max(0, baseScore + scriptScore));
    const passingScore = exam?.passingScore ?? 10;
    const passed = rawScore >= passingScore;
    // ── IA Review via Ollama (non-bloquant sur le score) ──────────────────────
    let aiReview = null;
    if (repoCheck.passed) {
        aiReview = await generateAIReview({ githubUrl: githubUrl, module }).catch(() => null);
    }
    return { passed, score: rawScore, details: checks, scriptResults, aiReview };
}
function resolveSandboxScripts(raw) {
    if (!raw)
        return [];
    const candidateList = Array.isArray(raw)
        ? raw
        : Array.isArray(raw.scripts)
            ? raw.scripts
            : [];
    return candidateList
        .map((entry, index) => normalizeSandboxScript(entry, index))
        .filter((item) => Boolean(item));
}
function normalizeSandboxScript(entry, index) {
    if (!entry || typeof entry !== "object")
        return null;
    const payload = entry;
    const command = typeof payload.command === "string" ? payload.command.trim() : "";
    if (!command)
        return null;
    const name = typeof payload.name === "string" && payload.name.trim().length > 0 ? payload.name.trim() : `Script ${index + 1}`;
    const weight = typeof payload.weight === "number" ? payload.weight : SCRIPT_WEIGHT_FALLBACK;
    const timeoutMs = typeof payload.timeoutMs === "number" ? payload.timeoutMs : undefined;
    const image = typeof payload.image === "string" ? payload.image : undefined;
    const stopOnFail = typeof payload.stopOnFail === "boolean" ? payload.stopOnFail : undefined;
    const env = sanitizeEnv(payload.env);
    return { name, command, weight, timeoutMs, image, stopOnFail, env };
}
function sanitizeEnv(env) {
    if (!env || typeof env !== "object")
        return undefined;
    const entries = Object.entries(env).filter(([, value]) => typeof value === "string");
    if (!entries.length)
        return undefined;
    return Object.fromEntries(entries);
}
// ─── Checks individuels ───────────────────────────────────────────────────────
function checkGithubUrl(url) {
    if (!url || !url.trim()) {
        return { name: "URL GitHub", passed: false, feedback: "Aucune URL fournie.", points: 0 };
    }
    const valid = /^https?:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+\/?/.test(url.trim());
    return {
        name: "URL GitHub",
        passed: valid,
        feedback: valid ? "URL GitHub valide." : "Format incorrect. Attendu : https://github.com/user/repo",
        points: 4,
    };
}
async function checkRepoAccessible(url) {
    try {
        const match = url.match(/github\.com\/([\w.-]+)\/([\w.-]+)/);
        if (!match)
            throw new Error("parse");
        const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}`;
        const res = await fetch(apiUrl, {
            headers: { "User-Agent": "learning-os-moulinette" },
            signal: AbortSignal.timeout(8000),
        });
        const data = (await res.json());
        if (!res.ok || data.private) {
            return { name: "Dépôt accessible", passed: false, feedback: "Repo introuvable ou privé. Rends-le public.", points: 0 };
        }
        return { name: "Dépôt accessible", passed: true, feedback: `Repo public trouvé : ${data.full_name}`, points: 4 };
    }
    catch {
        return { name: "Dépôt accessible", passed: false, feedback: "Impossible de vérifier le dépôt (timeout ou rate limit).", points: 0 };
    }
}
async function checkFileExists(repoUrl, filename) {
    try {
        const match = repoUrl.match(/github\.com\/([\w.-]+)\/([\w.-]+)/);
        if (!match)
            throw new Error("parse");
        const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}/contents/${filename}`;
        const res = await fetch(apiUrl, {
            headers: { "User-Agent": "learning-os-moulinette" },
            signal: AbortSignal.timeout(8000),
        });
        const found = res.ok;
        return {
            name: `Fichier ${filename}`,
            passed: found,
            feedback: found ? `${filename} présent et accessible.` : `${filename} manquant — obligatoire.`,
            points: 6,
        };
    }
    catch {
        return { name: `Fichier ${filename}`, passed: false, feedback: "Vérification impossible (timeout).", points: 0 };
    }
}
async function checkRepoHasContent(repoUrl) {
    try {
        const match = repoUrl.match(/github\.com\/([\w.-]+)\/([\w.-]+)/);
        if (!match)
            throw new Error("parse");
        const apiUrl = `https://api.github.com/repos/${match[1]}/${match[2]}/commits?per_page=1`;
        const res = await fetch(apiUrl, {
            headers: { "User-Agent": "learning-os-moulinette" },
            signal: AbortSignal.timeout(8000),
        });
        const commits = (await res.json());
        const hasCommits = res.ok && Array.isArray(commits) && commits.length > 0;
        return {
            name: "Contenu du dépôt",
            passed: hasCommits,
            feedback: hasCommits
                ? `Dépôt actif — dernier commit : ${commits[0]?.commit?.author?.date
                    ? new Date(commits[0].commit.author.date).toLocaleDateString("fr-FR")
                    : "récent"}`
                : "Dépôt vide. Pousse ton code avant de soumettre.",
            points: 6,
        };
    }
    catch {
        return { name: "Contenu du dépôt", passed: false, feedback: "Vérification impossible (timeout).", points: 0 };
    }
}
// ─── IA Review Ollama ─────────────────────────────────────────────────────────
async function generateAIReview({ githubUrl, module, }) {
    const exerciseList = module.exercises.map((e, i) => `${i + 1}. ${e.title}`).join("\n");
    const prompt = `Tu es un reviewer pédagogique bienveillant mais exigeant.
Un apprenant a soumis ce dépôt GitHub : ${githubUrl}
Pour le module : "${module.title}"
Description : ${module.description}
Exercices attendus :
${exerciseList}

Génère un feedback de review en 3-4 phrases :
- 1 point fort (ce qui semble bien fait d'après le nom du repo et la démarche)
- 1 point d'amélioration concret
- 1 question de compréhension à poser à l'apprenant

Sois direct, concis, en français. Pas de markdown.`;
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt,
            stream: false,
            options: { temperature: 0.5, num_predict: 200 },
        }),
        signal: AbortSignal.timeout(30000),
    });
    if (!res.ok)
        throw new Error(`Ollama ${res.status}`);
    const data = (await res.json());
    return (data.response ?? "").trim();
}
// ─── Deadline 22h42 ───────────────────────────────────────────────────────────
function isAfterDeadline(now, deadline) {
    if (deadline)
        return now > deadline;
    return now.getHours() > DEADLINE_HOUR || (now.getHours() === DEADLINE_HOUR && now.getMinutes() >= DEADLINE_MINUTE);
}
// ─── GPA ─────────────────────────────────────────────────────────────────────
async function recalculateGPA(enrollmentId) {
    const progresses = await db_1.db.moduleProgress.findMany({
        where: { enrollmentId, status: { in: ["COMPLETED", "FAILED"] } },
        include: { module: true },
    });
    const completed = progresses.filter((p) => p.status === "COMPLETED");
    const passedModules = completed.length;
    const failedModules = progresses.filter((p) => p.status === "FAILED").length;
    const totalModules = passedModules + failedModules;
    let totalWeight = 0;
    let weightedSum = 0;
    for (const p of completed) {
        const w = p.module.gpaWeight;
        const score = p.bestScore ?? p.lastScore ?? 0;
        totalWeight += w;
        weightedSum += score * w;
    }
    const gpaValue = totalWeight > 0 ? weightedSum / totalWeight : 0;
    await db_1.db.gPA.upsert({
        where: { enrollmentId },
        create: { enrollmentId, currentGpa: gpaValue, totalModules, passedModules, failedModules },
        update: { currentGpa: gpaValue, totalModules, passedModules, failedModules },
    });
    return gpaValue;
}
async function updateSeriousnessScore(enrollmentId, event) {
    const delta = {
        PASS: +2,
        LATE_PASS: -3,
        FAIL: -8,
        LATE_FAIL: -15,
    };
    const existing = await db_1.db.seriousnessScore.findUnique({ where: { enrollmentId } });
    if (!existing) {
        await db_1.db.seriousnessScore.create({
            data: { enrollmentId, deadlineScore: Math.max(0, 100 + delta[event]) },
        });
        return;
    }
    const newDeadline = Math.min(100, Math.max(0, existing.deadlineScore + delta[event]));
    const newTotal = Math.round((existing.presenceScore + newDeadline + existing.consistencyScore + existing.engagementScore) / 4);
    await db_1.db.seriousnessScore.update({
        where: { enrollmentId },
        data: { deadlineScore: newDeadline, total: newTotal },
    });
}
// ─── Déblocage module suivant ─────────────────────────────────────────────────
async function unlockNextModule(enrollmentId, currentModule) {
    const levelModules = currentModule.levelRef.modules.sort((a, b) => a.order - b.order);
    const currentIdx = levelModules.findIndex((m) => m.id === currentModule.id);
    if (currentIdx === -1)
        return null;
    const nextInLevel = levelModules[currentIdx + 1];
    if (nextInLevel) {
        await db_1.db.moduleProgress.upsert({
            where: { enrollmentId_moduleId: { enrollmentId, moduleId: nextInLevel.id } },
            create: {
                enrollmentId,
                moduleId: nextInLevel.id,
                status: "UNLOCKED",
                unlockedAt: new Date(),
                deadline: computeDeadline(new Date()),
            },
            update: {
                status: "UNLOCKED",
                unlockedAt: new Date(),
                deadline: computeDeadline(new Date()),
            },
        });
        const m = await db_1.db.module.findUnique({ where: { id: nextInLevel.id }, select: { id: true, title: true, code: true } });
        return m ?? null;
    }
    else {
        const levelModuleIds = levelModules.map((m) => m.id);
        const allCompleted = await db_1.db.moduleProgress.count({
            where: { enrollmentId, moduleId: { in: levelModuleIds }, status: "COMPLETED" },
        });
        if (allCompleted < levelModuleIds.length)
            return null;
        const nextLevel = await db_1.db.level.findFirst({
            where: { trackId: currentModule.levelRef.track.id, order: currentModule.levelRef.order + 1 },
            include: { modules: { where: { isPublished: true }, orderBy: { order: "asc" }, take: 1 } },
        });
        if (!nextLevel || nextLevel.modules.length === 0)
            return null;
        const firstModuleNextLevel = nextLevel.modules[0];
        await db_1.db.moduleProgress.upsert({
            where: { enrollmentId_moduleId: { enrollmentId, moduleId: firstModuleNextLevel.id } },
            create: { enrollmentId, moduleId: firstModuleNextLevel.id, status: "UNLOCKED", unlockedAt: new Date(), deadline: computeDeadline(new Date()) },
            update: { status: "UNLOCKED", unlockedAt: new Date(), deadline: computeDeadline(new Date()) },
        });
        await db_1.db.enrollment.update({ where: { id: enrollmentId }, data: { currentLevelOrder: nextLevel.order } });
        const m = await db_1.db.module.findUnique({ where: { id: firstModuleNextLevel.id }, select: { id: true, title: true, code: true } });
        return m ?? null;
    }
}
// ─── Helpers ──────────────────────────────────────────────────────────────────
function computeDeadline(from) {
    const d = new Date(from);
    d.setHours(DEADLINE_HOUR, DEADLINE_MINUTE, 0, 0);
    if (d <= from)
        d.setDate(d.getDate() + 1);
    return d;
}
exports.default = router;
