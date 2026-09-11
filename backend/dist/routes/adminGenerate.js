"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../lib/db");
const auth_1 = require("../middleware/auth");
const logger_1 = require("../lib/logger");
const router = (0, express_1.Router)();
const AI_PROVIDER = (process.env.AI_PROVIDER ?? "ollama");
const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY ?? "";
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
router.use(auth_1.authMiddleware);
router.use((req, res, next) => {
    if (!req.user || !["ADMIN", "SUPER_ADMIN"].includes(req.user.role)) {
        res.status(403).json({ error: "Non autorisé." });
        return;
    }
    next();
});
function cleanJson(raw) {
    const match = raw.match(/\{[\s\S]*\}/);
    return match ? match[0] : raw;
}
// ─── Module generation ────────────────────────────────────────────────────────
const moduleGenerateSchema = zod_1.z.object({
    levelId: zod_1.z.string().min(1),
    topic: zod_1.z.string().min(1),
    level: zod_1.z.string().optional(),
    durationDays: zod_1.z.number().optional(),
    provider: zod_1.z.string().optional(),
});
router.post("/modules/generate", async (req, res) => {
    try {
        const parsed = moduleGenerateSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "levelId et topic requis." });
            return;
        }
        const { levelId, topic, level = "BEGINNER", durationDays = 3 } = parsed.data;
        const levelRef = await db_1.db.level.findUnique({
            where: { id: levelId },
            include: { track: { include: { domain: true } } },
        });
        if (!levelRef) {
            res.status(404).json({ error: "Niveau introuvable." });
            return;
        }
        const domain = levelRef.track.domain.name;
        const prefix = domain.replace(/[^A-Z]/gi, "").substring(0, 3).toUpperCase() || "MOD";
        const code = `${prefix}-AI-${Date.now().toString().slice(-4)}`;
        let generated;
        let source;
        const provider = parsed.data.provider ?? AI_PROVIDER;
        try {
            if (provider === "openai") {
                if (!OPENAI_API_KEY)
                    throw new Error("OPENAI_API_KEY manquante");
                generated = await generateModuleWithOpenAI({ topic, level, durationDays, domain, code });
                source = "openai";
            }
            else {
                generated = await generateModuleWithOllama({ topic, level, durationDays, domain, code });
                source = "ollama";
            }
        }
        catch (err) {
            logger_1.logger.warn("[AI_MODULE] provider failed, fallback", { error: err instanceof Error ? err.message : String(err) });
            generated = generateModuleFallback({ topic, level, durationDays, domain, code });
            source = "fallback";
        }
        const count = await db_1.db.module.count({ where: { levelId } });
        const moduleData = await db_1.db.module.create({
            data: {
                levelId,
                code: generated.code,
                title: generated.title,
                description: generated.description,
                level: level,
                order: count + 1,
                durationDays,
                gpaWeight: level === "ADVANCED" ? 3 : level === "INTERMEDIATE" ? 2 : 1,
                isPublished: false,
                exercises: { create: generated.exercises },
                skills: { create: generated.skills.map((s) => ({ name: s })) },
            },
            include: { exercises: true, skills: true },
        });
        res.status(201).json({ success: true, module: moduleData, source });
    }
    catch (err) {
        logger_1.logger.error("[AI_MODULE_GENERATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
async function generateModuleWithOllama({ topic, level, durationDays, domain, code }) {
    const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant";
    const prompt = `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}".
Génère un module de formation complet sur le sujet : "${topic}".
Niveau : ${levelLabel}. Durée : ${durationDays} jours.

Réponds UNIQUEMENT en JSON valide, sans markdown, sans explication, avec cette structure exacte :
{
  "title": "Titre du module (50 car max)",
  "description": "Description pédagogique (150-200 car)",
  "exercises": [
    { "title": "Titre exercice 1", "description": "Description exercice 1 (80-120 car)", "order": 1, "difficulty": 1, "isDefi": false },
    { "title": "Titre exercice 2", "description": "Description exercice 2", "order": 2, "difficulty": 2, "isDefi": false },
    { "title": "Titre défi", "description": "Description défi", "order": 3, "difficulty": 3, "isDefi": true }
  ],
  "skills": [
    "Compétence 1 acquise",
    "Compétence 2 acquise",
    "Compétence 3 acquise"
  ]
}

JSON:`;
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt,
            stream: false,
            options: { temperature: 0.7, num_predict: 800 },
        }),
        signal: AbortSignal.timeout(60000),
    });
    if (!res.ok)
        throw new Error(`Ollama HTTP ${res.status}`);
    const data = (await res.json());
    const parsed = JSON.parse(cleanJson(data.response ?? ""));
    return {
        code,
        title: parsed.title ?? `${topic} — ${levelLabel}`,
        description: parsed.description ?? "",
        exercises: (parsed.exercises ?? []).map((e, i) => ({
            title: e.title,
            description: e.description,
            order: e.order ?? i + 1,
            difficulty: Math.min(Math.max(e.difficulty ?? 1, 1), 3),
            isDefi: e.isDefi ?? false,
        })),
        skills: (parsed.skills ?? []).slice(0, 5),
    };
}
async function generateModuleWithOpenAI({ topic, level, durationDays, domain, code }) {
    const levelLabel = level === "ADVANCED" ? "avancé" : level === "INTERMEDIATE" ? "intermédiaire" : "débutant";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            model: OPENAI_MODEL,
            messages: [
                { role: "system", content: `Tu es un expert en ingénierie pédagogique spécialisé dans le domaine "${domain}". Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code.` },
                { role: "user", content: `Génère un module de formation complet sur : "${topic}"
Niveau : ${levelLabel} | Durée : ${durationDays} jours | Domaine : ${domain}

Structure JSON exacte attendue :
{
  "title": "Titre concis (max 60 caractères)",
  "description": "Description pédagogique engageante (150-200 caractères)",
  "exercises": [
    { "title": "...", "description": "...", "order": 1, "difficulty": 1, "isDefi": false },
    { "title": "...", "description": "...", "order": 2, "difficulty": 2, "isDefi": false },
    { "title": "...", "description": "...", "order": 3, "difficulty": 3, "isDefi": true }
  ],
  "skills": ["Compétence 1", "Compétence 2", "Compétence 3"]
}` },
            ],
            temperature: 0.7,
            max_tokens: 800,
            response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(30000),
    });
    if (!res.ok)
        throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json());
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    return {
        code,
        title: parsed.title ?? `${topic} — ${levelLabel}`,
        description: parsed.description ?? "",
        exercises: (parsed.exercises ?? []).map((e, i) => ({
            title: e.title,
            description: e.description,
            order: e.order ?? i + 1,
            difficulty: Math.min(Math.max(e.difficulty ?? 1, 1), 3),
            isDefi: e.isDefi ?? false,
        })),
        skills: (parsed.skills ?? []).slice(0, 5),
    };
}
function generateModuleFallback({ topic, level, durationDays, domain, code }) {
    const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2];
    const label = level === "ADVANCED" ? "Maîtrise" : level === "INTERMEDIATE" ? "Pratique" : "Introduction";
    return {
        code,
        title: `${topic} — ${label}`,
        description: `Module centré sur "${topic}" dans le domaine ${domain}. Couvre les concepts fondamentaux, la mise en pratique et un projet de consolidation sur ${durationDays} jours.`,
        exercises: [
            { title: `Découverte — ${topic}`, description: `Explore les bases de ${topic}. Lis la documentation et complète les exemples guidés.`, order: 1, difficulty: difficulties[0], isDefi: false },
            { title: `Application — Mini-projet ${topic}`, description: `Construis un mini-projet fonctionnel en appliquant les concepts du brief.`, order: 2, difficulty: difficulties[1], isDefi: false },
            { title: "Défi — Va plus loin", description: "Ajoute une fonctionnalité non demandée, optimise ou rédige des tests unitaires.", order: 3, difficulty: difficulties[2], isDefi: true },
        ],
        skills: [
            `Comprendre et utiliser ${topic}`,
            "Produire un livrable professionnel",
            "Documenter et tester son code",
        ],
    };
}
// ─── Track generation ─────────────────────────────────────────────────────────
const trackGenerateSchema = zod_1.z.object({
    domainId: zod_1.z.string().min(1),
    name: zod_1.z.string().min(1),
    slug: zod_1.z.string().min(1),
    targetJob: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    levelCount: zod_1.z.number().optional(),
    modulesPerLevel: zod_1.z.number().optional(),
    durationDays: zod_1.z.number().optional(),
    provider: zod_1.z.string().optional(),
});
router.post("/tracks/generate", async (req, res) => {
    try {
        const parsed = trackGenerateSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "domainId, name, slug, targetJob requis." });
            return;
        }
        const { domainId, name, slug, targetJob, description, levelCount = 3, modulesPerLevel = 4, durationDays = 3 } = parsed.data;
        const domain = await db_1.db.domain.findUnique({ where: { id: domainId } });
        if (!domain) {
            res.status(404).json({ error: "Domaine introuvable." });
            return;
        }
        const normalizedSlug = slug.trim().toLowerCase();
        const existing = await db_1.db.track.findUnique({ where: { slug: normalizedSlug } });
        if (existing) {
            res.status(409).json({ error: "Ce slug est déjà utilisé." });
            return;
        }
        const levelModuleCount = Math.max(1, Math.min(8, Number(modulesPerLevel)));
        const levelTotal = Math.max(1, Math.min(6, Number(levelCount)));
        const days = Math.max(1, Math.min(14, Number(durationDays)));
        let generated;
        let source;
        const provider = parsed.data.provider ?? AI_PROVIDER;
        try {
            if (provider === "openai") {
                if (!OPENAI_API_KEY)
                    throw new Error("OPENAI_API_KEY manquante");
                generated = await generateTrackWithOpenAI({ name, targetJob, domain: domain.name, description, levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days });
                source = "openai";
            }
            else {
                generated = await generateTrackWithOllama({ name, targetJob, domain: domain.name, description, levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days });
                source = "ollama";
            }
        }
        catch (err) {
            logger_1.logger.warn("[AI_TRACK] provider failed, fallback", { error: err instanceof Error ? err.message : String(err) });
            generated = generateTrackFallback({ name, targetJob, domain: domain.name, levelCount: levelTotal, modulesPerLevel: levelModuleCount, durationDays: days });
            source = "fallback";
        }
        const track = await db_1.db.track.create({
            data: {
                domainId,
                name: generated.name,
                slug: normalizedSlug,
                description: generated.description,
                targetJob: generated.targetJob ?? targetJob,
                estimatedMonths: Math.ceil((levelTotal * levelModuleCount * days) / 30),
                language: "FR",
                mode: "AI_GENERATED",
                trackType: "FULL_RECONVERSION",
                isPublished: false,
                levels: {
                    create: generated.levels.map((level, levelIndex) => ({
                        name: level.name,
                        order: levelIndex + 1,
                        description: level.description,
                        modules: {
                            create: level.modules.map((module, moduleIndex) => ({
                                code: `${domain.name.replace(/[^A-Z]/gi, "").substring(0, 3).toUpperCase() || "AI"}-L${levelIndex + 1}M${moduleIndex + 1}-${Date.now().toString().slice(-4)}`,
                                title: module.title,
                                description: module.description,
                                level: module.level,
                                order: moduleIndex + 1,
                                durationDays: days,
                                gpaWeight: module.level === "ADVANCED" ? 3 : module.level === "INTERMEDIATE" ? 2 : 1,
                                isPublished: false,
                                exercises: {
                                    create: module.exercises.map((ex) => ({
                                        title: ex.title,
                                        description: ex.description,
                                        order: ex.order,
                                        difficulty: ex.difficulty,
                                        isDefi: ex.isDefi,
                                        isBlocking: ex.isDefi,
                                    })),
                                },
                                skills: {
                                    create: module.skills.slice(0, 5).map((skill) => ({ name: skill })),
                                },
                                exams: {
                                    create: {
                                        title: `Évaluation — ${module.title}`,
                                        description: `Examen final du module ${module.title}.`,
                                        passingScore: 10,
                                        maxScore: 20,
                                        maxAttempts: 3,
                                    },
                                },
                            })),
                        },
                    })),
                },
            },
            include: {
                levels: {
                    include: {
                        modules: {
                            include: { exercises: true, skills: true },
                        },
                    },
                },
            },
        });
        logger_1.logger.info("[AI_TRACK] generated", { trackId: track.id, source });
        res.status(201).json({ success: true, track, source });
    }
    catch (err) {
        logger_1.logger.error("[AI_TRACK_GENERATE]", { error: err instanceof Error ? err.message : String(err) });
        res.status(500).json({ error: "Erreur serveur." });
    }
});
function buildTrackPrompt(opts) {
    return `Tu es un architecte pédagogique expert en reconversion professionnelle.
Conçois un parcours complet intitulé "${opts.name}" menant au métier de ${opts.targetJob} dans le domaine "${opts.domain}".
${opts.description ? `Contexte : ${opts.description}` : ""}

Le parcours contient ${opts.levelCount} niveaux, chacun avec ${opts.modulesPerLevel} modules de ${opts.durationDays} jours.
Chaque module comprend 3 exercices (2 classiques puis 1 défi) et 3 à 5 compétences acquises.

Réponds UNIQUEMENT en JSON valide, sans markdown, avec cette structure exacte :
{
  "name": "Titre du parcours",
  "description": "Description du parcours (150-250 caractères)",
  "targetJob": "Intitulé métier visé",
  "levels": [
    {
      "name": "Nom du niveau 1",
      "description": "Objectifs du niveau",
      "modules": [
        {
          "title": "Titre du module",
          "description": "Description pédagogique",
          "level": "BEGINNER" | "INTERMEDIATE" | "ADVANCED",
          "exercises": [
            { "title": "...", "description": "...", "order": 1, "difficulty": 1, "isDefi": false },
            { "title": "...", "description": "...", "order": 2, "difficulty": 2, "isDefi": false },
            { "title": "...", "description": "...", "order": 3, "difficulty": 3, "isDefi": true }
          ],
          "skills": ["Compétence 1", "Compétence 2", "Compétence 3"]
        }
      ]
    }
  ]
}

JSON :`;
}
async function generateTrackWithOllama(opts) {
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt: buildTrackPrompt(opts),
            stream: false,
            options: { temperature: 0.7, num_predict: 2500 },
        }),
        signal: AbortSignal.timeout(120000),
    });
    if (!res.ok)
        throw new Error(`Ollama HTTP ${res.status}`);
    const data = (await res.json());
    return normalizeTrackData(JSON.parse(cleanJson(data.response ?? "")));
}
async function generateTrackWithOpenAI(opts) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            model: OPENAI_MODEL,
            messages: [
                { role: "system", content: "Tu es un architecte pédagogique expert en reconversion professionnelle. Réponds UNIQUEMENT en JSON valide, sans markdown ni balises de code." },
                { role: "user", content: buildTrackPrompt(opts) },
            ],
            temperature: 0.7,
            max_tokens: 2500,
            response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(60000),
    });
    if (!res.ok)
        throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json());
    return normalizeTrackData(JSON.parse(data.choices?.[0]?.message?.content ?? "{}"));
}
function normalizeTrackData(parsed) {
    const p = parsed;
    return {
        name: typeof p.name === "string" ? p.name : "Parcours généré",
        description: typeof p.description === "string" ? p.description : "",
        targetJob: typeof p.targetJob === "string" ? p.targetJob : "",
        levels: (p.levels ?? []).map((level, li) => {
            const l = level;
            return {
                name: typeof l.name === "string" ? l.name : `Niveau ${li + 1}`,
                description: typeof l.description === "string" ? l.description : "",
                modules: (l.modules ?? []).map((module, mi) => {
                    const m = module;
                    const levelLabel = typeof m.level === "string" ? m.level.toUpperCase() : "BEGINNER";
                    const level = ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(levelLabel)
                        ? levelLabel
                        : "BEGINNER";
                    const exercises = (m.exercises ?? []).map((ex, i) => {
                        const e = ex;
                        const difficulty = Math.min(Math.max(Number(e.difficulty) || 1, 1), 3);
                        return {
                            title: typeof e.title === "string" ? e.title : `Exercice ${i + 1}`,
                            description: typeof e.description === "string" ? e.description : "",
                            order: Number(e.order) || i + 1,
                            difficulty,
                            isDefi: Boolean(e.isDefi) || difficulty === 3,
                        };
                    });
                    if (exercises.length === 0) {
                        const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2];
                        exercises.push({ title: "Découverte", description: "Explore les concepts fondamentaux.", order: 1, difficulty: difficulties[0], isDefi: false }, { title: "Application", description: "Mets en pratique sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false }, { title: "Défi", description: "Va plus loin avec un défi technique.", order: 3, difficulty: difficulties[2], isDefi: true });
                    }
                    return {
                        title: typeof m.title === "string" ? m.title : `Module ${mi + 1}`,
                        description: typeof m.description === "string" ? m.description : "",
                        level,
                        exercises,
                        skills: (m.skills ?? []).map((s) => String(s)),
                    };
                }),
            };
        }),
    };
}
function generateTrackFallback(opts) {
    const levels = [];
    const levelNames = ["Fondamentaux", "Pratique professionnelle", "Maîtrise avancée", "Spécialisation", "Expertise", "Projet final"];
    const moduleLevelFor = (levelIndex, totalLevels) => {
        if (levelIndex < totalLevels / 3)
            return "BEGINNER";
        if (levelIndex < (2 * totalLevels) / 3)
            return "INTERMEDIATE";
        return "ADVANCED";
    };
    for (let li = 0; li < opts.levelCount; li++) {
        const levelName = levelNames[li] ?? `Niveau ${li + 1}`;
        const modules = [];
        for (let mi = 0; mi < opts.modulesPerLevel; mi++) {
            const level = moduleLevelFor(li, opts.levelCount);
            const difficulties = level === "ADVANCED" ? [2, 3, 3] : level === "INTERMEDIATE" ? [1, 2, 3] : [1, 1, 2];
            modules.push({
                title: `${opts.name} — ${levelName} · Module ${mi + 1}`,
                description: `Module ${mi + 1} du niveau ${levelName} pour le parcours ${opts.name}.`,
                level,
                exercises: [
                    { title: "Découverte", description: "Explore les concepts fondamentaux.", order: 1, difficulty: difficulties[0], isDefi: false },
                    { title: "Application", description: "Mets en pratique sur un mini-projet.", order: 2, difficulty: difficulties[1], isDefi: false },
                    { title: "Défi", description: "Va plus loin avec un défi technique.", order: 3, difficulty: difficulties[2], isDefi: true },
                ],
                skills: ["Comprendre les fondamentaux", "Produire un livrable", "Documenter son travail"],
            });
        }
        levels.push({ name: levelName, description: `Objectifs du niveau ${levelName}.`, modules });
    }
    return {
        name: opts.name,
        description: `Parcours IA généré pour devenir ${opts.targetJob} en ${opts.domain}.`,
        targetJob: opts.targetJob,
        levels,
    };
}
exports.default = router;
