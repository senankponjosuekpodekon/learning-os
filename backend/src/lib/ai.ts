import OpenAI from "openai"
import { logger } from "./logger"

const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null

export async function getRecommendations(prompt: string): Promise<string> {
  if (!openai) {
    logger.warn("[AI] OPENAI_API_KEY manquant — retourne une recommandation par défaut.")
    return "Aucune clé OpenAI configurée. Voici des conseils généraux : relis le cours, pratique chaque exercice, et demande de l'aide sur le forum si tu bloques."
  }

  try {
    const res = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [
        { role: "system", content: "Tu es un tuteur pédagogique pour une plateforme de reconversion professionnelle. Donne des conseils courts, concrets et encourageants en français." },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 400,
    })
    return res.choices[0]?.message?.content?.trim() || "Aucune recommandation générée."
  } catch (err) {
    logger.error("[AI]", { error: err instanceof Error ? err.message : String(err) })
    return "L'IA est temporairement indisponible. Continue avec le prochain module disponible sur ton dashboard."
  }
}
