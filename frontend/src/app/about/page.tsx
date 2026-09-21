import Link from "next/link"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { CheckCircle2, Sparkles, Shield, Users, Flame, Globe, ArrowRight, Play } from "lucide-react"

export async function generateMetadata() {
  const t = await getTranslations("about")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
    alternates: {
      canonical: "https://learning-os.com/about",
    },
    authors: [{ name: "Learning OS" }],
    openGraph: {
      title: t("og_title"),
      description: t("og_description"),
      type: "website",
      locale: "fr_FR",
      url: "https://learning-os.com/about",
    },
  }
}

const pillarIcons = [Shield, Sparkles, Users]
const commitmentIcons = [Flame, Globe, Shield]

function getMilestones(t: Awaited<ReturnType<typeof getTranslations>>) {
  return t.raw("milestones") as { title: string; description: string; status: string; date: string }[]
}

function getStats(t: Awaited<ReturnType<typeof getTranslations>>) {
  return t.raw("stats") as { value: string; label: string }[]
}

function getPillars(t: Awaited<ReturnType<typeof getTranslations>>) {
  const raw = t.raw("pillars") as { title: string; description: string }[]
  return raw.map((p, i) => ({ ...p, icon: pillarIcons[i] }))
}

function getLeadership(t: Awaited<ReturnType<typeof getTranslations>>) {
  return t.raw("leadership") as { role: string; content: string }[]
}

function getCommitmentList(t: Awaited<ReturnType<typeof getTranslations>>) {
  const raw = t.raw("commitment_list") as string[]
  return raw.map((content, i) => ({ content, icon: commitmentIcons[i] }))
}

export default async function AboutPage() {
  const t = await getTranslations("about")
  const isLoggedIn = !!(await cookies()).get("auth-token")?.value
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Learning OS",
    url: "https://learning-os.com",
    description: t("jsonLd_description"),
    foundingDate: "2026",
    sameAs: ["https://www.linkedin.com/company/learning-os"],
    slogan: t("jsonLd_slogan"),
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="relative overflow-hidden border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid lg:grid-cols-2 gap-10 items-center">
            <div>
              <p className="uppercase text-xs tracking-[0.3em] mb-4" style={{ color: "var(--primary)" }}>
                {t("hero_tag")}
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">
                {t("hero_title")}
              </h1>
              <p className="text-base lg:text-lg mb-8" style={{ color: "var(--foreground-muted)" }}>
                {t("hero_subtitle")}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={isLoggedIn ? "/dashboard" : "/auth/register"}
                  prefetch
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
                  style={{ background: "var(--primary)" }}
                >
                  {t("hero_cta_primary")} <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/pricing"
                  prefetch
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
                  style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
                >
                  {t("hero_cta_secondary")} <Play className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="grid gap-4">
              {getStats(t).map((stat) => (
                <div key={stat.label} className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <div className="text-3xl font-bold">{stat.value}</div>
                  <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 grid lg:grid-cols-3 gap-6">
        {getPillars(t).map((pillar) => (
          <div key={pillar.title} className="border rounded-2xl p-6 h-full flex flex-col gap-3" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: "rgba(99,102,241,0.12)" }}>
              <pillar.icon className="w-5 h-5" style={{ color: "var(--primary)" }} />
            </div>
            <h3 className="text-lg font-semibold">{pillar.title}</h3>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{pillar.description}</p>
          </div>
        ))}
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="grid lg:grid-cols-2 gap-10">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] mb-3" style={{ color: "var(--primary)" }}>{t("roadmap_title")}</p>
            <h2 className="text-2xl font-bold mb-4">{t("roadmap_title")}</h2>
            <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
              {t("roadmap_subtitle")}
            </p>
            <div className="space-y-4">
              {getMilestones(t).map((milestone) => (
                <div key={milestone.title} className="border rounded-2xl p-4 flex items-start gap-3" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <CheckCircle2
                    className="w-5 h-5 mt-0.5"
                    style={{
                      color:
                        milestone.status === "done"
                          ? "var(--success)"
                          : milestone.status === "in-progress"
                            ? "var(--warning)"
                            : "var(--foreground-muted)",
                    }}
                  />
                  <div>
                    <div className="text-sm font-semibold">{milestone.title}</div>
                    <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{milestone.description}</p>
                    <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{milestone.date}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="border rounded-3xl p-6 flex flex-col gap-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h3 className="text-lg font-semibold">{t("roles_title")}</h3>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("roles_description")}
            </p>
            {getLeadership(t).map((item) => (
              <div key={item.role}>
                <div className="text-sm font-semibold mb-1" style={{ color: "var(--foreground)" }}>{item.role}</div>
                <p className="text-xs" style={{ color: "var(--foreground-muted)" }}>{item.content}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 border-t" style={{ borderColor: "var(--border)" }}>
        <div className="grid lg:grid-cols-2 gap-8">
          <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h3 className="text-lg font-semibold mb-3">{t("commitment_title")}</h3>
            <ul className="space-y-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
              {getCommitmentList(t).map((item) => (
                <li key={item.content} className="flex items-start gap-2">
                  <item.icon className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
                  {item.content}
                </li>
              ))}
            </ul>
          </div>
          <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h3 className="text-lg font-semibold mb-3">{t("join_title")}</h3>
            <p className="text-sm mb-5" style={{ color: "var(--foreground-muted)" }}>
              {t("join_description")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/onboarding/entry-test" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl text-white" style={{ background: "var(--primary)" }}>
                {t("test_cta")}
              </Link>
              <Link href="/domains" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl" style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}>
                {t("domains_cta")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
