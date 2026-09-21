"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const router = useRouter()

  useEffect(() => {
    console.error("[Error Boundary]", error)
  }, [error])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="max-w-md rounded-xl border border-border bg-surface p-8 shadow-lg">
        <h1 className="text-2xl font-semibold text-foreground">Une erreur est survenue</h1>
        <p className="mt-2 text-foreground-muted">
          L&apos;application a rencontré un problème inattendu. Réessayez ou contactez le support.
        </p>
        {error.digest && (
          <p className="mt-4 rounded bg-surface-2 px-3 py-1 font-mono text-xs text-foreground-muted">
            ID: {error.digest}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={reset}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
          >
            Réessayer
          </button>
          <button
            onClick={() => router.push("/dashboard")}
            className="inline-flex items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium"
          >
            Tableau de bord
          </button>
        </div>
      </div>
    </main>
  )
}
