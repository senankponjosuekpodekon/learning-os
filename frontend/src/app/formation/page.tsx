import Link from "next/link"
import { getTranslations, getLocale } from "next-intl/server"
import { CheckCircle2, CalendarDays, ArrowRight } from "lucide-react"
import { SITE_URL } from "@/lib/site"
import { COHORT, CONTACT_URL } from "@/lib/formation"

export async function generateMetadata() {
  const t = await getTranslations("formation")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
    alternates: { canonical: `${SITE_URL}/formation` },
    openGraph: { title: t("metadata_title"), description: t("metadata_description"), type: "website", url: `${SITE_URL}/formation` },
  }
}

type Module = { title: string; hours: string; content: string; deliverable: string }
type Faq = { q: string; a: string }

export default async function FormationPage() {
  const t = await getTranslations("formation")
  const locale = await getLocale()
  const fmt = (iso: string, withTime = false) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long", ...(withTime ? { timeStyle: "short", timeZone: "Africa/Porto-Novo" } : {}) }).format(new Date(iso))
  const xof = (n: number) => `${new Intl.NumberFormat(locale).format(n)} FCFA`
  const modules = t.raw("modules") as Module[]
  const audience = t.raw("audience") as string[]
  const outcomes = t.raw("outcomes") as string[]
  const faq = t.raw("faq") as Faq[]

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: t("course_name"),
    description: t("metadata_description"),
    provider: { "@type": "Organization", name: "Stiamond Digital", sameAs: "https://stiamond.net" },
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "online",
      startDate: COHORT.startDate,
      endDate: COHORT.endDate,
    },
  }

  const card = { background: "var(--surface)", borderColor: "var(--border)" }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-4xl mx-auto px-6 py-16 lg:py-24">
          <p className="uppercase text-xs tracking-[0.3em] mb-4" style={{ color: "var(--primary)" }}>{t("tag")}</p>
          <h1 className="text-3xl lg:text-5xl font-bold leading-tight mb-4">{t("title")}</h1>
          <p className="text-lg mb-6" style={{ color: "var(--foreground-muted)" }}>{t("subtitle")}</p>
          <p className="flex items-center gap-2 text-sm font-medium mb-8">
            <CalendarDays className="w-4 h-4" style={{ color: "var(--primary)" }} />
            {t("next_cohort", { start: fmt(COHORT.startDate), end: fmt(COHORT.endDate), seats: COHORT.seats })}
          </p>
          <a
            href={CONTACT_URL}
            className="inline-flex items-center gap-2 text-white px-8 py-4 rounded-xl font-semibold transition-opacity hover:opacity-90"
            style={{ background: "var(--primary)" }}
          >
            {t("cta")} <ArrowRight className="w-4 h-4" />
          </a>
          <p className="text-sm mt-4" style={{ color: "var(--foreground-muted)" }}>
            {t("webinar", { date: fmt(COHORT.webinarDate, true), deadline: fmt(COHORT.registrationDeadline) })}
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-6 py-14 space-y-14">
        <section className="grid md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xl font-semibold mb-4">{t("audience_title")}</h2>
            <ul className="space-y-3">
              {audience.map((item) => (
                <li key={item} className="flex gap-3 text-sm"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--primary)" }} />{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-semibold mb-4">{t("outcomes_title")}</h2>
            <ul className="space-y-3">
              {outcomes.map((item) => (
                <li key={item} className="flex gap-3 text-sm"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--primary)" }} />{item}</li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4">{t("program_title")}</h2>
          <div className="space-y-4">
            {modules.map((m) => (
              <div key={m.title} className="border rounded-2xl p-5" style={card}>
                <div className="flex items-baseline justify-between gap-4 mb-2">
                  <h3 className="font-semibold">{m.title}</h3>
                  <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{m.hours}</span>
                </div>
                <p className="text-sm mb-2" style={{ color: "var(--foreground-muted)" }}>{m.content}</p>
                <p className="text-sm"><span className="font-medium">{t("deliverable")}</span> {m.deliverable}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4">{t("pricing_title")}</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="border rounded-2xl p-5" style={card}>
              <h3 className="font-semibold mb-1">{t("standard")}</h3>
              <p className="text-2xl font-bold mb-1">{xof(COHORT.priceStandardXof)}</p>
              <p className="text-xs mb-3" style={{ color: "var(--foreground-muted)" }}>{t("international_price", { price: COHORT.priceStandardEur })}</p>
              <p className="text-sm">{t("standard_includes")}</p>
            </div>
            <div className="border rounded-2xl p-5" style={card}>
              <h3 className="font-semibold mb-1">{t("vip")}</h3>
              <p className="text-2xl font-bold mb-1">{xof(COHORT.priceVipXof)}</p>
              <p className="text-xs mb-3" style={{ color: "var(--foreground-muted)" }}>{t("international_price", { price: COHORT.priceVipEur })}</p>
              <p className="text-sm">{t("vip_includes")}</p>
            </div>
          </div>
          <p className="text-sm mt-4" style={{ color: "var(--foreground-muted)" }}>{t("installments")}</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4">{t("about_title")}</h2>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("about_text")}</p>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4">{t("faq_title")}</h2>
          <div className="space-y-4">
            {faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-medium text-sm mb-1">{f.q}</h3>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="text-center border rounded-2xl p-8" style={card}>
          <h2 className="text-xl font-semibold mb-2">{t("final_title")}</h2>
          <p className="text-sm mb-5" style={{ color: "var(--foreground-muted)" }}>{t("final_text")}</p>
          <a href={CONTACT_URL} className="inline-flex items-center gap-2 text-white px-6 py-3 rounded-xl font-semibold hover:opacity-90" style={{ background: "var(--primary)" }}>
            {t("cta")} <ArrowRight className="w-4 h-4" />
          </a>
          <p className="text-xs mt-4"><Link href="/contact" className="underline">{t("contact_link")}</Link></p>
        </section>
      </div>
    </div>
  )
}
