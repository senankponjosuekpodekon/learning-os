import { llmGenerateJson, jsonSchemaSpec, type LLMLang } from "./llm"

const QUESTIONS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["questions"],
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["id", "question", "type", "options", "expectedPoints"],
        properties: {
          id: { type: "string" },
          question: { type: "string" },
          type: { type: "string", enum: ["open", "code", "mcq"] },
          options: { type: ["array", "null"], items: { type: "string" } },
          expectedPoints: { type: ["array", "null"], items: { type: "string" } },
        },
      },
    },
  },
}

const SCORE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "notes", "feedback"],
  properties: {
    score: { type: "number" },
    notes: { type: "string" },
    feedback: { type: "string" },
  },
}

export type AIQuestion = {
  id: string
  question: string
  type: "open" | "code" | "mcq"
  options?: string[]
  expectedPoints?: string[]
}

export type AIAnswer = {
  questionId: string
  answer: string
}

export type AIReviewResult = {
  questions: AIQuestion[]
}

export type AIScoreResult = {
  score: number
  notes: string
  feedback: string
}

export async function generateAIReviewQuestions({
  moduleTitle,
  moduleDescription,
  exercises,
  skills,
  lang,
}: {
  moduleTitle: string
  moduleDescription: string
  exercises: { title: string; description: string }[]
  skills: { name: string }[]
  lang?: LLMLang
}): Promise<AIReviewResult> {
  const exerciseList = exercises.map((e, i) => `${i + 1}. ${e.title}: ${e.description}`).join("\n")
  const skillList = skills.map((s) => `- ${s.name}`).join("\n")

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

Génère 3 à 5 questions adaptées au niveau du module. Sois exigeant mais pédagogique. JSON :`

  const { data: parsed } = await llmGenerateJson<{
    questions?: Array<{ id?: string; question?: string; type?: string; options?: string[] | null; expectedPoints?: string[] | null }>
  }>({
    prompt,
    temperature: 0.6,
    maxTokens: 800,
    jsonSchema: jsonSchemaSpec("review_questions", QUESTIONS_JSON_SCHEMA),
    lang,
  })

  const questions: AIQuestion[] = (parsed.questions ?? []).map((q, i) => ({
    id: q.id ?? `q${i + 1}`,
    question: q.question ?? "Question",
    type: ["open", "code", "mcq"].includes(q.type ?? "") ? (q.type as "open" | "code" | "mcq") : "open",
    options: q.options ?? undefined,
    expectedPoints: q.expectedPoints ?? undefined,
  }))

  return { questions }
}

export async function scoreAIAnswers({
  moduleTitle,
  moduleDescription,
  questions,
  answers,
  lang,
}: {
  moduleTitle: string
  moduleDescription: string
  questions: AIQuestion[]
  answers: AIAnswer[]
  lang?: LLMLang
}): Promise<AIScoreResult> {
  const qaPairs = questions.map((q) => {
    const answer = answers.find((a) => a.questionId === q.id)?.answer ?? ""
    return `Q: ${q.question}\nExpected: ${(q.expectedPoints ?? []).join("; ")}\nA: ${answer}`
  }).join("\n\n")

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
JSON :`

  const { data: parsed } = await llmGenerateJson<{ score?: number; notes?: string; feedback?: string }>({
    prompt,
    temperature: 0.4,
    maxTokens: 400,
    jsonSchema: jsonSchemaSpec("review_score", SCORE_JSON_SCHEMA),
    lang,
  })

  return {
    score: Math.min(20, Math.max(0, Number(parsed.score) || 0)),
    notes: parsed.notes ?? "",
    feedback: parsed.feedback ?? "",
  }
}
