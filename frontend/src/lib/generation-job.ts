import { apiFetch } from "@/lib/api"

export type GenerationJobState = {
  id: string
  type: string
  status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED"
  result: unknown
  error: string | null
}

// Poll un job de génération IA jusqu'à completion (2,5s, max ~8 min).
// Le backend répond 202 immédiatement — plus de timeout Cloudflare.
export async function pollGenerationJob(
  jobId: string,
  options?: { intervalMs?: number; timeoutMs?: number }
): Promise<GenerationJobState> {
  const intervalMs = options?.intervalMs ?? 2500
  const timeoutMs = options?.timeoutMs ?? 8 * 60 * 1000
  const startedAt = Date.now()

  for (;;) {
    const res = await apiFetch(`/api/admin/generate/jobs/${jobId}`)
    if (!res.ok) {
      throw new Error("Job introuvable ou expiré.")
    }
    const job = (await res.json()) as GenerationJobState
    if (job.status === "SUCCEEDED") return job
    if (job.status === "FAILED") {
      throw new Error(job.error ?? "La génération a échoué.")
    }
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error("La génération prend trop de temps — réessayez.")
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
}
