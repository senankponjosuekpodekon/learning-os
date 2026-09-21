import { llmGenerateJson, jsonSchemaSpec, type LLMLang } from "./llm"
import { getPrompt } from "./prompts"

export type DocumentKind = "RESUME" | "COVER_LETTER" | "OTHER"

export type DocumentReviewResult = {
  score: number
  summary: string
  strengths: string[]
  improvements: string[]
  missingKeywords: string[]
  rewrittenExcerpts: { original: string; improved: string; reason: string }[]
}

const REVIEW_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["score", "summary", "strengths", "improvements", "missingKeywords", "rewrittenExcerpts"],
  properties: {
    score: { type: "number" },
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    improvements: { type: "array", items: { type: "string" } },
    missingKeywords: { type: "array", items: { type: "string" } },
    rewrittenExcerpts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["original", "improved", "reason"],
        properties: {
          original: { type: "string" },
          improved: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
  },
}

const KIND_LABEL: Record<DocumentKind, string> = {
  RESUME: "un CV",
  COVER_LETTER: "une lettre de motivation",
  OTHER: "un document professionnel",
}

/**
 * Extrait le texte brut d'un buffer uploadé (PDF, DOCX, TXT/MD).
 * Les parsers sont chargés dynamiquement : si la dep manque, on lève une erreur claire.
 */
export async function extractTextFromBuffer(buffer: Buffer, mimetype: string, filename: string): Promise<string> {
  const ext = filename.toLowerCase().split(".").pop() ?? ""

  if (mimetype === "application/pdf" || ext === "pdf") {
    const mod = await import("pdf-parse").catch(() => null)
    if (!mod) throw new Error("Parsing PDF indisponible (pdf-parse non installé). Colle le texte directement.")
    const pdfParse = (mod as { default?: (b: Buffer) => Promise<{ text: string }> }).default ?? (mod as unknown as (b: Buffer) => Promise<{ text: string }>)
    const data = await pdfParse(buffer)
    return data.text
  }

  if (
    mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimetype === "application/msword" ||
    ext === "docx" ||
    ext === "doc"
  ) {
    const mod = await import("mammoth").catch(() => null)
    if (!mod) throw new Error("Parsing DOCX indisponible (mammoth non installé). Colle le texte directement.")
    const result = await (mod as { extractRawText: (o: { buffer: Buffer }) => Promise<{ value: string }> }).extractRawText({ buffer })
    return result.value
  }

  // texte brut / markdown
  return buffer.toString("utf-8")
}

/**
 * Review IA d'un document (CV, lettre…) optionnellement confronté à une offre d'emploi.
 */
export async function reviewDocument({
  documentText,
  documentType,
  jobDescription,
  lang,
}: {
  documentText: string
  documentType: DocumentKind
  jobDescription?: string
  lang?: LLMLang
}): Promise<DocumentReviewResult> {
  const kindLabel = KIND_LABEL[documentType]
  const jobSection = jobDescription
    ? `\nOffre d'emploi ciblée (adapte l'analyse aux mots-clés et exigences de cette offre) :\n${jobDescription}\n`
    : ""

  const defaultPrompt = `Tu es un recruteur senior qui relit ${kindLabel} d'un candidat en reconversion professionnelle.

Document à analyser :
"""
${documentText.slice(0, 12000)}
"""
${jobSection}
Évalue le document comme le ferait un recruteur (7 secondes de lecture). Réponds UNIQUEMENT en JSON valide :
{
  "score": 14,
  "summary": "Impression générale en 2-3 phrases",
  "strengths": ["point fort 1", "point fort 2"],
  "improvements": ["amélioration concrète 1", "amélioration 2"],
  "missingKeywords": ["mot-clé de l'offre absent du document"],
  "rewrittenExcerpts": [
    { "original": "phrase faible du document", "improved": "réécriture avec verbe d'action + résultat mesurable", "reason": "pourquoi c'est mieux" }
  ]
}

Règles : score sur 20, exigeant mais bienveillant. Si aucune offre n'est fournie, missingKeywords peut être vide. Propose 2-4 rewrittenExcerpts maximum, tirés du document réel. JSON :`

  // Override admin possible (clé "document_review") — placeholders : {{kindLabel}}, {{documentText}}, {{jobSection}}.
  const prompt = await getPrompt("document_review", defaultPrompt, {
    kindLabel,
    documentText: documentText.slice(0, 12000),
    jobSection,
  })

  const { data: parsed } = await llmGenerateJson<Partial<DocumentReviewResult>>({
    prompt,
    temperature: 0.4,
    maxTokens: 1500,
    jsonSchema: jsonSchemaSpec("document_review", REVIEW_JSON_SCHEMA),
    lang,
  })

  return {
    score: Math.min(20, Math.max(0, Number(parsed.score) || 0)),
    summary: parsed.summary ?? "",
    strengths: parsed.strengths ?? [],
    improvements: parsed.improvements ?? [],
    missingKeywords: parsed.missingKeywords ?? [],
    rewrittenExcerpts: (parsed.rewrittenExcerpts ?? []).map((r) => ({
      original: r?.original ?? "",
      improved: r?.improved ?? "",
      reason: r?.reason ?? "",
    })),
  }
}
