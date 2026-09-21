"use client"

import { useLocale } from "next-intl"
import { useRouter } from "next/navigation"
import { Globe } from "lucide-react"

/** Toggle FR/EN — set le cookie NEXT_LOCALE puis recharge pour re-render server-side. */
export function LanguageSwitcher() {
  const locale = useLocale()
  const router = useRouter()
  const next = locale === "fr" ? "en" : "fr"

  function switchLocale() {
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }

  return (
    <button
      onClick={switchLocale}
      aria-label={`Switch to ${next === "fr" ? "French" : "English"}`}
      className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium transition-colors"
      style={{ color: "var(--foreground-muted)", border: "1px solid var(--border)" }}
    >
      <Globe className="w-3.5 h-3.5" />
      {next.toUpperCase()}
    </button>
  )
}
