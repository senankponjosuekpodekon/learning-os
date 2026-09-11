"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const node_crypto_1 = require("node:crypto");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const submission_events_1 = require("../lib/submission-events");
const email_1 = require("../lib/email");
const certificate_1 = require("../lib/certificate");
const rate_limit_1 = require("../lib/rate-limit");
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
    clientRequestId: zod_1.z.string().optional(),
});
router.get("/live", (req, res) => {
    const channel = typeof req.query.requestId === "string" ? req.query.requestId : "";
    if (!channel) {
        res.status(400).json({ error: "requestId requis" });
        return;
    }
    res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
    });
    const send = (event) => {
        try {
            res.write(`data: ${JSON.stringify(event)}\n\n`);
        }
        catch {
            unsubscribe();
        }
    };
    const unsubscribe = (0, submission_events_1.subscribeToSubmission)(channel, send);
    send({ type: "CONNECTED" });
    req.on("close", () => unsubscribe());
});
router.post("/create", auth_1.authMiddleware, async (req, res) => {
    let liveChannel = null;
    try {
        const limiter = await (0, rate_limit_1.hitRateLimit)({ identifier: `submission:${req.user.userId}`, limit: 3, windowMs: 10 * 60_000 });
        if (!limiter.ok) {
            res.status(429).json({ error: `Trop de soumissions. Réessaie dans ${limiter.retryAfter}s.` });
            return;
        }
        const parsed = createSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Données invalides." });
            return;
        }
        const { moduleId, githubUrl, fileUrl, clientRequestId } = parsed.data;
        const channel = clientRequestId || (0, node_crypto_1.randomUUID)();
        liveChannel = channel;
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
            where: { userId: req.user?.userId, isActive: true, trackId: moduleData.levelRef.trackId },
            include: { track: true, gpa: true, seriousnessScore: true },
        });
        if (!enrollment) {
            res.status(403).json({ error: "Tu n'es pas inscrit sur le parcours de ce module." });
            return;
        }
        const progress = await db_1.db.moduleProgress.findUnique({
            where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
        });
        if (!progress || progress.status === "LOCKED") {
            res.status(403).json({ error: "Module verrouillé ou non débloqué." });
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
        (0, submission_events_1.emitSubmissionEvent)(channel, { type: "START", message: `Correction du module ${moduleData.code}` });
        // ── Lancer la Moulinette ──────────────────────────────────────────────────
        const results = await runMoulinette({
            githubUrl,
            fileUrl,
            module: { title: moduleData.title, description: moduleData.description, exercises: moduleData.exercises },
            exam: moduleData.exams[0] ?? null,
            liveChannel: channel,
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
            const user = await db_1.db.user.findUnique({ where: { id: req.user.userId } });
            if (results.passed) {
                await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_PASS" : "PASS");
                const nextModule = await unlockNextModule(enrollment.id, moduleData);
                // Certificat automatique si GPA >= seuil du track
                if (updatedGpa >= enrollment.track.minGpaForCert) {
                    const completedCount = await db_1.db.moduleProgress.count({
                        where: { enrollmentId: enrollment.id, status: "COMPLETED" },
                    });
                    void (0, certificate_1.issueCertificate)({
                        userId: req.user.userId,
                        trackId: enrollment.trackId,
                        enrollmentId: enrollment.id,
                        finalGpa: updatedGpa,
                        seriousnessScore: enrollment.seriousnessScore?.total ?? 100,
                        completedModules: completedCount,
                    }).catch((err) => logger_1.logger.error("[AUTO_CERTIFICATE_ERROR]", { error: err instanceof Error ? err.message : String(err) }));
                }
                // Email résultat
                if (user?.email) {
                    void (0, email_1.sendSubmissionResultEmail)({
                        to: user.email,
                        name: user.name ?? "Apprenant",
                        moduleTitle: moduleData.title,
                        moduleCode: moduleData.code,
                        score: results.score,
                        passed: true,
                        gpa: updatedGpa,
                        userId: user.id,
                    }).catch((err) => logger_1.logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }));
                    // Email module suivant débloqué
                    if (nextModule) {
                        void (0, email_1.sendModuleUnlockedEmail)({
                            to: user.email,
                            name: user.name ?? "Apprenant",
                            moduleTitle: nextModule.title,
                            moduleCode: nextModule.code,
                            deadlineStr: new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }),
                            userId: user.id,
                        }).catch((err) => logger_1.logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }));
                    }
                }
            }
            else {
                await updateSeriousnessScore(enrollment.id, deadlineMissed ? "LATE_FAIL" : "FAIL");
                // Email échec
                if (user?.email) {
                    void (0, email_1.sendSubmissionResultEmail)({
                        to: user.email,
                        name: user.name ?? "Apprenant",
                        moduleTitle: moduleData.title,
                        moduleCode: moduleData.code,
                        score: results.score,
                        passed: false,
                        gpa: updatedGpa,
                        userId: user.id,
                    }).catch((err) => logger_1.logger.error("[EMAIL_ERROR]", { error: err instanceof Error ? err.message : String(err) }));
                }
            }
        }
        (0, submission_events_1.emitSubmissionEvent)(channel, { type: "COMPLETE", passed: results.passed, score: results.score });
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
        if (liveChannel) {
            (0, submission_events_1.emitSubmissionEvent)(liveChannel, { type: "ERROR", message: "La correction a échoué. Réessaie dans quelques minutes." });
        }
        res.status(500).json({ error: "Erreur serveur." });
    }
});
// ─── Moulinette ───────────────────────────────────────────────────────────────
async function runMoulinette({ githubUrl, fileUrl, module, exam, liveChannel, }) {
    const checks = [];
    let scriptResults = [];
    const sandboxScripts = resolveSandboxScripts(exam?.gradingCriteria);
    const push = (event) => {
        if (liveChannel)
            (0, submission_events_1.emitSubmissionEvent)(liveChannel, event);
    };
    // ── Check 1 : URL GitHub valide ──────────────────────────────────────────
    push({ type: "CHECK_START", name: "URL GitHub" });
    const urlCheck = checkGithubUrl(githubUrl);
    checks.push(urlCheck);
    push({ type: "CHECK_RESULT", name: urlCheck.name, passed: urlCheck.passed, feedback: urlCheck.feedback, points: urlCheck.points });
    if (!urlCheck.passed) {
        return { passed: false, score: 0, details: checks, scriptResults, aiReview: null };
    }
    // ── Check 2 : Repo accessible (HEAD request) ──────────────────────────────
    push({ type: "CHECK_START", name: "Dépôt accessible" });
    const repoCheck = await checkRepoAccessible(githubUrl);
    checks.push(repoCheck);
    push({ type: "CHECK_RESULT", name: repoCheck.name, passed: repoCheck.passed, feedback: repoCheck.feedback, points: repoCheck.points });
    // ── Check 3 : README présent via API GitHub ───────────────────────────────
    push({ type: "CHECK_START", name: "README" });
    const readmeCheck = await checkFileExists(githubUrl, "README.md");
    checks.push(readmeCheck);
    push({ type: "CHECK_RESULT", name: readmeCheck.name, passed: readmeCheck.passed, feedback: readmeCheck.feedback, points: readmeCheck.points });
    // ── Check 4 : Contenu non vide (au moins 1 commit visible) ───────────────
    push({ type: "CHECK_START", name: "Activité du repo" });
    const contentCheck = await checkRepoHasContent(githubUrl);
    checks.push(contentCheck);
    push({ type: "CHECK_RESULT", name: contentCheck.name, passed: contentCheck.passed, feedback: contentCheck.feedback, points: contentCheck.points });
    if (repoCheck.passed && sandboxScripts.length > 0) {
        try {
            scriptResults = await (0, moulinette_1.executeSandboxScripts)({
                githubUrl: githubUrl ?? undefined,
                fileUrl: fileUrl ?? undefined,
                scripts: sandboxScripts,
                onEvent: (event) => forwardSandboxEvent(event, push),
            });
        }
        catch (err) {
            logger_1.logger.error("[moulinette] sandbox failed", { error: err instanceof Error ? err.message : String(err) });
            push({ type: "ERROR", message: "Erreur lors de l'exécution des scripts Moulinette." });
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
        push({ type: "AI_REVIEW", message: "Analyse IA du dépôt" });
        aiReview = await generateAIReview({ githubUrl: githubUrl, module }).catch(() => null);
    }
    return { passed, score: rawScore, details: checks, scriptResults, aiReview };
}
function forwardSandboxEvent(event, push) {
    switch (event.type) {
        case "SCRIPT_START":
            push({ type: "SCRIPT_START", name: event.script });
            break;
        case "SCRIPT_RESULT":
            push({
                type: "SCRIPT_RESULT",
                name: event.script,
                passed: event.success,
                feedback: summarizeOutput(event.output),
                weight: event.weight,
                durationMs: event.durationMs,
            });
            break;
        default:
            break;
    }
}
function summarizeOutput(output) {
    if (!output)
        return "";
    const cleaned = output.replace(/\u001b\[[0-9;]*m/g, "").trim();
    return cleaned.length > 280 ? `${cleaned.slice(0, 277)}...` : cleaned;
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
