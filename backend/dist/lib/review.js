"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanJson = cleanJson;
exports.generateAIReviewQuestions = generateAIReviewQuestions;
exports.scoreAIAnswers = scoreAIAnswers;
const OLLAMA_URL = process.env.OLLAMA_URL ?? "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL ?? "qwen2.5-coder:7b";
function cleanJson(raw) {
    const match = raw.match(/\{[\s\S]*\}/);
    return match ? match[0] : raw;
}
async function generateAIReviewQuestions({ moduleTitle, moduleDescription, exercises, skills, }) {
    const exerciseList = exercises.map((e, i) => `${i + 1}. ${e.title}: ${e.description}`).join("\n");
    const skillList = skills.map((s) => `- ${s.name}`).join("\n");
    const prompt = `Tu es un reviewer pédagogique senior. Génère un entretien de review oral/écrit pour évaluer la compréhension d'un apprenant sur le module suivant.

Titre du module : ${moduleTitle}
Description : ${moduleDescription}
Exercices du module :
${exerciseList}
Compétences visées :
${skillList}

Réponds UNIQUEMENT en JSON valide, sans markdown, avec cette structure exacte :
{
  "questions": [
    {
      "id": "q1",
      "question": "Question 1 (ouverte, concise)",
      "type": "open",
      "expectedPoints": ["point clé 1", "point clé 2"]
    },
    {
      "id": "q2",
      "question": "Question 2",
      "type": "open",
      "expectedPoints": ["point clé"]
    }
  ]
}

Génère 3 à 5 questions adaptées au niveau du module. Sois exigeant mais pédagogique. JSON :`;
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt,
            stream: false,
            options: { temperature: 0.6, num_predict: 800 },
        }),
        signal: AbortSignal.timeout(30000),
    });
    if (!res.ok)
        throw new Error(`Ollama ${res.status}`);
    const data = (await res.json());
    const raw = (data.response ?? "").trim();
    const parsed = JSON.parse(cleanJson(raw));
    const questions = (parsed.questions ?? []).map((q, i) => ({
        id: q.id ?? `q${i + 1}`,
        question: q.question ?? "Question",
        type: ["open", "code", "mcq"].includes(q.type ?? "") ? q.type : "open",
        options: q.options,
        expectedPoints: q.expectedPoints,
    }));
    return { questions };
}
async function scoreAIAnswers({ moduleTitle, moduleDescription, questions, answers, }) {
    const qaPairs = questions.map((q) => {
        const answer = answers.find((a) => a.questionId === q.id)?.answer ?? "";
        return `Q: ${q.question}\nExpected: ${(q.expectedPoints ?? []).join("; ")}\nA: ${answer}`;
    }).join("\n\n");
    const prompt = `Tu es un évaluateur pédagogique. Voici un module et les réponses d'un apprenant à un review.

Module : ${moduleTitle}
Description : ${moduleDescription}

${qaPairs}

Évalue les réponses sur 20. Sois exigeant mais juste. Réponds UNIQUEMENT en JSON valide :
{
  "score": 15,
  "notes": "Appréciation pédagogique en 2-3 phrases",
  "feedback": "Points forts + axes d'amélioration concrets"
}
JSON :`;
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt,
            stream: false,
            options: { temperature: 0.4, num_predict: 400 },
        }),
        signal: AbortSignal.timeout(30000),
    });
    if (!res.ok)
        throw new Error(`Ollama ${res.status}`);
    const data = (await res.json());
    const raw = (data.response ?? "").trim();
    const parsed = JSON.parse(cleanJson(raw));
    return {
        score: Math.min(20, Math.max(0, Number(parsed.score) || 0)),
        notes: parsed.notes ?? "",
        feedback: parsed.feedback ?? "",
    };
}
