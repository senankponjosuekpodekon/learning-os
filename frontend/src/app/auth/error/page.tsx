"use client"

import { Suspense } from "react"
import { useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import Link from "next/link"

function ErrorContent() {
  const t = useTranslations("auth")
  const searchParams = useSearchParams()
  const error = searchParams.get("error")

  const messages: Record<string, string> = {
    AccessDenied: t("error_access_denied"),
    Configuration: t("error_configuration"),
    Verification: t("error_verification"),
    Default: t("error_default"),
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center" style={{ background: "var(--background)" }}>
      <div className="max-w-md rounded-xl border p-8 shadow-lg" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <h1 className="text-2xl font-semibold" style={{ color: "var(--foreground)" }}>{t("error_title")}</h1>
        <p className="mt-2" style={{ color: "var(--foreground-muted)" }}>
          {messages[error || "Default"] || messages.Default}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/auth/login"
            className="px-4 py-2 rounded-lg text-sm font-medium text-white"
            style={{ background: "var(--primary)" }}
          >
            {t("login_link")}
          </Link>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg text-sm font-medium border"
            style={{ borderColor: "var(--border)", color: "var(--foreground)" }}
          >
            {t("home_link")}
          </Link>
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
