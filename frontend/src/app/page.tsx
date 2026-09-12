import Link from "next/link"
import { ArrowRight, BookOpen, Award, Users, TrendingUp, Zap, Shield } from "lucide-react"
import { getTranslations } from "next-intl/server"
import HomeNav from "./HomeNav"

const sectors = [
  { icon: "sector_1_icon", label: "sector_1_label", count: "sector_1_count", color: "from-indigo-500/20 to-indigo-600/5" },
  { icon: "sector_2_icon", label: "sector_2_label", count: "sector_2_count", color: "from-orange-500/20 to-orange-600/5" },
  { icon: "sector_3_icon", label: "sector_3_label", count: "sector_3_count", color: "from-sky-500/20 to-sky-600/5" },
  { icon: "sector_4_icon", label: "sector_4_label", count: "sector_4_count", color: "from-green-500/20 to-green-600/5" },
  { icon: "sector_5_icon", label: "sector_5_label", count: "sector_5_count", color: "from-red-500/20 to-red-600/5" },
  { icon: "sector_6_icon", label: "sector_6_label", count: "sector_6_count", color: "from-yellow-500/20 to-yellow-600/5" },
]

const stats = [
  { value: "stat_1_value", label: "stat_1_label" },
  { value: "stat_2_value", label: "stat_2_label" },
  { value: "stat_3_value", label: "stat_3_label" },
  { value: "stat_4_value", label: "stat_4_label" },
]

const features = [
  {
    icon: <Zap className="w-5 h-5 text-indigo-400" />,
    title: "feature_1_title",
    desc: "feature_1_desc",
  },
  {
    icon: <Users className="w-5 h-5 text-sky-400" />,
    title: "feature_2_title",
    desc: "feature_2_desc",
  },
  {
    icon: <Award className="w-5 h-5 text-amber-400" />,
    title: "feature_3_title",
    desc: "feature_3_desc",
  },
  {
    icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
    title: "feature_4_title",
    desc: "feature_4_desc",
  },
  {
    icon: <BookOpen className="w-5 h-5 text-blue-400" />,
    title: "feature_5_title",
    desc: "feature_5_desc",
  },
  {
    icon: <Shield className="w-5 h-5 text-violet-400" />,
    title: "feature_6_title",
    desc: "feature_6_desc",
  },
]

export default async function HomePage() {
  const t = await getTranslations("home")
  return (
    <div className="min-h-screen" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      <HomeNav />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(99,102,241,0.1) 0%, transparent 60%)" }} />
        <div className="max-w-7xl mx-auto px-6 py-28 md:py-40 text-center relative">
          <div className="inline-flex items-center gap-2 border rounded-full px-4 py-1.5 text-xs mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--success)" }} />
            {t("hero_badge")}
          </div>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            {t("hero_title_line1")}<br />
            <span style={{ color: "var(--primary)" }}>{t("hero_title_line2")}</span>
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            {t("hero_description")}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/domains"
              className="inline-flex items-center gap-2 text-white px-8 py-4 rounded-xl font-semibold text-base transition-opacity hover:opacity-90"
              style={{ background: "var(--primary)" }}
            >
              {t("cta_primary")} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 border px-8 py-4 rounded-xl font-semibold text-base transition-colors hover:opacity-80"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              {t("cta_secondary")}
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y" style={{ borderColor: "var(--border)", background: "rgba(26,26,46,0.5)" }}>
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-3xl md:text-4xl font-bold mb-1" style={{ color: "var(--primary)" }}>{t(stat.value)}</div>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t(stat.label)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Secteurs */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">{t("sectors_title")}</h2>
          <p className="text-lg max-w-xl mx-auto" style={{ color: "var(--foreground-muted)" }}>
            {t("sectors_subtitle")}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {sectors.map((sector) => (
            <Link
              key={sector.label}
              href="/domains"
              className={`group bg-gradient-to-br ${sector.color} border rounded-xl p-6 hover:scale-[1.02] transition-all`}
              style={{ borderColor: "var(--border)" }}
            >
              <div className="text-3xl mb-3">{t(sector.icon)}</div>
              <div className="font-semibold mb-1">{t(sector.label)}</div>
              <div className="text-sm flex items-center justify-between" style={{ color: "var(--foreground-muted)" }}>
                {t(sector.count)}
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="border-y" style={{ borderColor: "var(--border)", background: "rgba(26,26,46,0.3)" }}>
        <div className="max-w-7xl mx-auto px-6 py-24">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">{t("features_title")}</h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: "var(--foreground-muted)" }}>
              {t("features_subtitle")}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="border rounded-xl p-6 transition-colors" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-4" style={{ background: "var(--surface-2)" }}>
                  {f.icon}
                </div>
                <h3 className="font-semibold mb-2">{t(f.title)}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>{t(f.desc)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="border rounded-2xl p-12 md:p-16" style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.15), rgba(14,165,233,0.08))", borderColor: "rgba(99,102,241,0.2)" }}>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">{t("cta_final_title")}</h2>
          <p className="text-lg mb-8 max-w-lg mx-auto" style={{ color: "var(--foreground-muted)" }}>
            {t("cta_final_subtitle")}
          </p>
          <Link
            href="/domains"
            className="inline-flex items-center gap-2 text-white px-10 py-4 rounded-xl font-semibold text-base transition-opacity hover:opacity-90"
            style={{ background: "var(--primary)" }}
          >
            {t("cta_final_button")} <ArrowRight className="w-4 h-4" />
          </Link>
          <p className="text-xs mt-4" style={{ color: "var(--foreground-muted)" }}>
            {t("cta_final_legal")}
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-xs">L</span>
            </div>
            <span className="font-semibold">Learning OS</span>
          </div>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("footer_copyright")}</p>
          <div className="flex gap-6 text-sm" style={{ color: "var(--foreground-muted)" }}>
            <Link href="/legal" className="hover:text-white transition-colors">{t("footer_legal")}</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">{t("footer_privacy")}</Link>
            <Link href="/contact" className="hover:text-white transition-colors">{t("footer_contact")}</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
