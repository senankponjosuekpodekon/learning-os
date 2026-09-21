"use client"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center text-foreground">
        <div className="max-w-md rounded-xl border border-border bg-surface p-8 shadow-lg">
          <h1 className="text-2xl font-semibold">Une erreur critique est survenue</h1>
          <p className="mt-2 text-foreground-muted">
            Impossible de charger la page. Réessayez ou contactez le support.
          </p>
          {error.digest && (
            <p className="mt-4 rounded bg-surface-2 px-3 py-1 font-mono text-xs text-foreground-muted">
              ID: {error.digest}
            </p>
          )}
          <button
            onClick={reset}
            className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-primary-dark"
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  )
}
