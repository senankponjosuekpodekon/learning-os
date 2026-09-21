import { llmGenerate, type LLMLang } from "./llm"
import { logger } from "./logger"

export async function getRecommendations(prompt: string, lang?: LLMLang): Promise<string> {
  try {
    const { text } = await llmGenerate({
      system:
        "Tu es un tuteur pédagogique pour une plateforme de reconversion professionnelle. Donne des conseils courts, concrets et encourageants.",
      prompt,
      temperature: 0.7,
      maxTokens: 400,
      lang,
    })
    return text || "Aucune recommandation générée."
  } catch (err) {
    logger.error("[AI]", { error: err instanceof Error ? err.message : String(err) })
    return "L'IA est temporairement indisponible. Continue avec le prochain module disponible sur ton dashboard."
  }
}
