"use client"

import { Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"

function ErrorContent() {
  const searchParams = useSearchParams()
  const error = searchParams.get("error")

  const messages: Record<string, string> = {
    AccessDenied: "Vous n'avez pas les droits pour accéder à cette page.",
    Configuration: "Problème de configuration de l'authentification.",
    Verification: "La vérification a échoué.",
    Default: "Une erreur d'authentification est survenue.",
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <div className="max-w-md rounded-xl border border-border bg-surface p-8 shadow-lg">
        <h1 className="text-2xl font-semibold text-foreground">Accès refusé</h1>
        <p className="mt-2 text-foreground-muted">
          {messages[error || "Default"] || messages.Default}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button asChild variant="default">
            <Link href="/auth/login">Se connecter</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">Accueil</Link>
          </Button>
        </div>
      </div>
    </main>
  )
}

export default function AuthErrorPage() {
  return (
    <Suspense fallback={null}>
      <ErrorContent />
    </Suspense>
  )
}
