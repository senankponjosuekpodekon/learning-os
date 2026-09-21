import { apiFetch } from "@/lib/api"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { ArrowRight, Clock, TrendingUp, Users, ChevronRight } from "lucide-react"

export async function generateMetadata() {
  const t = await getTranslations("domains_page")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
}

const sectorIcon: Record<string, string> = {
  DIGITAL: "💻",
  INDUSTRY: "🏭",
  AERONAUTICS: "✈️",
  ENERGY: "⚡",
  HEALTH: "🏥",
  LOGISTICS: "📦",
}

function getTrendConfig(t: Awaited<ReturnType<typeof getTranslations>>) {
  return {
    GROWING: { label: t("trend_growing"), color: "var(--success)", bg: "rgba(16,185,129,0.1)" },
    STABLE: { label: t("trend_stable"), color: "var(--info)", bg: "rgba(59,130,246,0.1)" },
    EMERGING: { label: t("trend_emerging"), color: "var(--warning)", bg: "rgba(245,158,11,0.1)" },
    DECLINING: { label: t("trend_declining"), color: "var(--error)", bg: "rgba(239,68,68,0.1)" },
  }
}

function getTrackTypeLabel(t: Awaited<ReturnType<typeof getTranslations>>) {
  return {
    FULL_RECONVERSION: t("track_type_full_reconversion"),
    SPECIALIZATION: t("track_type_specialization"),
    UPSKILLING: t("track_type_upskilling"),
  } as Record<string, string>
}

type Domain = {
  id: string
  name: string
  description: string
  sector: string
  trend: string
  marketSkills: { id: string; name: string; demandScore: number | null }[]
  tracks: {
    id: string
    name: string
    slug: string
    description: string
    trackType: string
    estimatedMonths: number
    averageSalary: string | null
    targetJob: string
    _count: { levels: number }
  }[]
}

export default async function DomainsPage() {
  const t = await getTranslations("domains_page")
  const res = await apiFetch("/api/catalog/domains", { cache: "no-store" })
  const data = (await res.json().catch(() => ({}))) as { domains?: Domain[] }
  const domains: Domain[] = data.domains ?? []

  const totalTracks = domains.reduce((acc, d) => acc + d.tracks.length, 0)

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      {/* Nav */}
      <nav className="border-b sticky top-0 z-40 backdrop-blur-md" style={{ borderColor: "var(--border)", background: "rgba(15,15,26,0.9)" }}>
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-bold text-sm">Learning OS</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/auth/login" className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("login")}
            </Link>
            <Link
              href="/auth/register"
              className="text-sm font-medium text-white px-4 py-2 rounded-lg"
              style={{ background: "var(--primary)" }}
            >
              {t("start")}
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-12">
        {/* Header */}
        <div className="mb-12 text-center">
          <div
            className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full mb-4"
            style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            {t("tracks_count", { count: totalTracks })}
          </div>
          <h1 className="text-3xl font-bold mb-3">{t("title")}</h1>
          <p className="text-base max-w-xl mx-auto" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>

        {/* Domaines */}
        <div className="space-y-12">
          {domains.length === 0 ? (
            <div className="text-center py-20" style={{ color: "var(--foreground-muted)" }}>
              {t("empty")}
            </div>
          ) : (
            domains.map((domain) => {
              const trendConfig = getTrendConfig(t)
              const trend = trendConfig[domain.trend as keyof typeof trendConfig] ?? trendConfig.STABLE
              return (
                <section key={domain.id}>
                  {/* Header domaine */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl"
                        style={{ background: "var(--surface)" }}
                      >
                        {sectorIcon[domain.sector] ?? "📚"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <h2 className="text-xl font-bold">{domain.name}</h2>
                          <span
                            className="text-xs px-2 py-0.5 rounded-full font-medium"
                            style={{ background: trend.bg, color: trend.color }}
                          >
                            {trend.label}
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
                          {domain.description}
                        </p>
                      </div>
                    </div>
                    <div className="text-xs flex-shrink-0" style={{ color: "var(--foreground-muted)" }}>
                      {t("tracks", { count: domain.tracks.length })}
                    </div>
                  </div>

                  {/* Compétences marché */}
                  {domain.marketSkills.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-5">
                      <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                        {t("market_skills")}
                      </span>
                      {domain.marketSkills.map((sk) => (
                        <span
                          key={sk.id}
                          className="text-xs px-2.5 py-1 rounded-full border"
                          style={{ borderColor: "var(--border)", color: "var(--foreground-muted)", background: "var(--surface)" }}
                        >
                          {sk.name}
                          {sk.demandScore && (
                            <span className="ml-1.5 font-medium" style={{ color: "var(--success)" }}>
                              {sk.demandScore}%
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Grille parcours */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {domain.tracks.map((track) => (
                      <div
                        key={track.id}
                        className="group border rounded-2xl p-5 transition-all hover:border-indigo-500/50 hover:-translate-y-0.5"
                        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
                      >
                        <div className="flex items-start justify-between mb-3">
                          <span
                            className="text-xs px-2 py-0.5 rounded-full"
                            style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}
                          >
                            {getTrackTypeLabel(t)[track.trackType] ?? track.trackType}
                          </span>
                          <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--primary)" }} />
                        </div>

                        <h3 className="font-semibold mb-1 leading-snug">{track.name}</h3>
                        <p className="text-xs mb-4 leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                          {track.description}
                        </p>

                        <div className="flex items-center gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {t("month", { count: track.estimatedMonths })}
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" />
                            {t("levels", { count: track._count.levels })}
                          </div>
                          {track.averageSalary && (
                            <div className="flex items-center gap-1" style={{ color: "var(--success)" }}>
                              <TrendingUp className="w-3.5 h-3.5" />
                              {track.averageSalary}
                            </div>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
                          <div className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>
                            {t("target_job")}{" "}
                            <span style={{ color: "var(--foreground)" }}>{track.targetJob}</span>
                          </div>
                          <Link
                            href={`/track/${track.slug}`}
                            className="text-xs font-semibold inline-flex items-center gap-1"
                            style={{ color: "var(--primary)" }}
                          >
                            {t("discover")}
                            <ChevronRight className="w-3.5 h-3.5" style={{ color: "var(--primary)" }} />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )
            })
          )}
        </div>

        {/* CTA bas */}
        <div
          className="mt-16 border rounded-2xl p-10 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <h2 className="text-xl font-bold mb-2">{t("cta_title")}</h2>
          <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
            {t("cta_description")}
          </p>
          <Link
            href="/auth/register"
            className="inline-flex items-center gap-2 text-white px-6 py-3 rounded-xl font-medium text-sm"
            style={{ background: "var(--primary)" }}
          >
            {t("cta_button")} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
