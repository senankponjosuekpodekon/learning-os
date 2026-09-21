"use client"

import { useTranslations } from "next-intl"
import Link from "next/link"
import { Sparkles, ArrowRight } from "lucide-react"

/** Bannière affichée quand le quota freemium IA est dépassé (HTTP 429). */
export function UpgradeBanner({ limit }: { limit?: number }) {
  const t = useTranslations("upgrade")
  return (
    <div
      className="rounded-2xl p-5 flex items-center gap-4"
      style={{
        background: "linear-gradient(135deg, rgba(99,102,241,0.12), rgba(14,165,233,0.06))",
        border: "1px solid rgba(99,102,241,0.25)",
      }}
    >
      <Sparkles className="w-6 h-6 flex-shrink-0" style={{ color: "var(--primary)" }} />
      <div className="flex-1">
        <p className="font-semibold text-sm">{t("title")}</p>
        <p className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>
          {t("description", { limit: limit ?? 3 })}
        </p>
      </div>
      <Link
        href="/pricing"
        className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium flex-shrink-0"
        style={{ background: "var(--primary)", color: "white" }}
      >
        {t("cta")} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  )
}
