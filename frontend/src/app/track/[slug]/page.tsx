import { apiFetch } from "@/lib/api"
import { SITE_URL } from "@/lib/site"
import { getTranslations, getLocale } from "next-intl/server"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import Link from "next/link"
import { ArrowRight, Clock, Flame, Target, Users, BookOpen, Calendar, Shield } from "lucide-react"
import { CheckoutButton } from "@/components/checkout-button"

function getValueProps(t: Awaited<ReturnType<typeof getTranslations>>) {
  return [
    {
      icon: Target,
      title: t("value_prop_1_title"),
      description: t("value_prop_1_desc"),
    },
    {
      icon: Flame,
      title: t("value_prop_2_title"),
      description: t("value_prop_2_desc"),
    },
    {
      icon: Shield,
      title: t("value_prop_3_title"),
      description: t("value_prop_3_desc"),
    },
  ]
}

type Track = {
  id: string
  name: string
  slug: string
  description: string
  targetJob: string
  estimatedMonths: number
  averageSalary: string | null
  isPublished: boolean
  domain: { name: string }
  levels: {
    id: string
    order: number
    name: string
    description: string
    modules: {
      id: string
      code: string
      level: string
      title: string
      description: string
      durationDays: number
      skills: { id: string; name: string }[]
      _count: { exercises: number }
    }[]
  }[]
  promos: { id: string; name: string; startDate: string | null }[]
}

async function getTrack(slug: string): Promise<Track | null> {
  const res = await apiFetch(`/api/catalog/tracks/${slug}`, { cache: "no-store" })
  if (!res.ok) return null
  const data = (await res.json()) as { track: Track }
  return data.track
}

export default async function PublicTrackPage({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTranslations("track_page")
  const locale = await getLocale()
  const { slug } = await params
  const isLoggedIn = !!(await cookies()).get("auth-token")?.value

  const track = await getTrack(slug)

  if (!track || !track.isPublished) {
    notFound()
  }

  const totalModules = track.levels.reduce((sum, lvl) => sum + lvl.modules.length, 0)
  const totalExercises = track.levels.reduce(
    (sum, lvl) => sum + lvl.modules.reduce((acc, mod) => acc + mod._count.exercises, 0),
    0
  )

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOccupationalProgram",
    name: track.name,
    description: track.description,
    programPrerequisites: track.targetJob,
    timeToComplete: `P${Math.max(1, track.estimatedMonths ?? 1)}M`,
    provider: {
      "@type": "Organization",
      name: "Learning OS",
      url: SITE_URL,
    },
    numberOfCredits: totalModules,
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] mb-3" style={{ color: "var(--primary)" }}>
              {track.domain.name}
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">{track.name}</h1>
            <p className="text-base lg:text-lg mb-6" style={{ color: "var(--foreground-muted)" }}>
              {t("objective", { job: track.targetJob, months: track.estimatedMonths })}
            </p>
            <div className="flex flex-wrap gap-3">
              <CheckoutButton
                plan="MONTHLY"
                trackId={track.id}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
                style={{ background: "var(--primary)" }}
              >
                {t("join_promo")} <ArrowRight className="w-4 h-4" />
              </CheckoutButton>
              <Link
                href={isLoggedIn ? "/onboarding/entry-test" : "/auth/register"}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
                style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
              >
                {t("entry_test")}
              </Link>
            </div>
          </div>
          <div className="grid gap-4">
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("estimated_duration")}</div>
              <div className="text-3xl font-bold">{t("months", { count: track.estimatedMonths })}</div>
            </div>
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("modules_and_exercises")}</div>
              <div className="text-3xl font-bold">{t("modules_exercises_count", { modules: totalModules, exercises: totalExercises })}</div>
            </div>
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("target_salary")}</div>
              <div className="text-3xl font-bold">{track.averageSalary}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 grid lg:grid-cols-3 gap-6">
        {getValueProps(t).map((item) => (
          <div key={item.title} className="border rounded-2xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ background: "rgba(99,102,241,0.12)" }}>
              <item.icon className="w-5 h-5" style={{ color: "var(--primary)" }} />
            </div>
            <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{item.description}</p>
          </div>
        ))}
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-16">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold">{t("program_title")}</h2>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("program_summary", { levels: track.levels.length, modules: totalModules, exercises: totalExercises })}
          </div>
        </div>
        <div className="space-y-6">
          {track.levels.map((level) => (
            <div key={level.id} className="border rounded-3xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
                <div className="text-xs uppercase tracking-wide" style={{ color: "var(--primary)" }}>
                  {t("level", { order: level.order })}
                </div>
                <h3 className="text-xl font-semibold">{level.name}</h3>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{level.description}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {level.modules.length === 0 ? (
                  <div className="px-6 py-6 text-sm" style={{ color: "var(--foreground-muted)" }}>
                    {t("modules_in_progress")}
                  </div>
                ) : (
                  level.modules.map((module) => (
                    <div key={module.id} className="px-6 py-5 grid md:grid-cols-[1.5fr_1fr] gap-6">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <BookOpen className="w-4 h-4" style={{ color: "var(--primary)" }} />
                          <div className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>
                            {module.code} · {module.level}
                          </div>
                        </div>
                        <h4 className="text-md font-semibold">{module.title}</h4>
                        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{module.description}</p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <div className="text-xs uppercase tracking-wide" style={{ color: "var(--foreground-muted)" }}>
                          {t("skills")}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {module.skills.length === 0 ? (
                            <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>{t("to_specify")}</span>
                          ) : (
                            module.skills.map((skill) => (
                              <span key={skill.id} className="text-xs px-2 py-1 rounded-full" style={{ background: "var(--surface-2)" }}>
                                {skill.name}
                              </span>
                            ))
                          )}
                        </div>
                        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                          {t("exercises_count", { count: module._count.exercises, days: module.durationDays })}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20 grid lg:grid-cols-2 gap-8">
        <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <h3 className="text-lg font-semibold mb-3">{t("active_promos")}</h3>
          {track.promos.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t("no_active_promos")}
            </p>
          ) : (
            <div className="space-y-4">
              {track.promos.map((promo) => (
                <div key={promo.id} className="border rounded-2xl px-4 py-3 flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
                  <div>
                    <div className="text-sm font-semibold">{promo.name}</div>
                    <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                      {promo.startDate ? t("start_date", { date: new Date(promo.startDate).toLocaleDateString(locale) }) : t("start_soon")}
                    </div>
                  </div>
                  <Calendar className="w-4 h-4" style={{ color: "var(--primary)" }} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <h3 className="text-lg font-semibold mb-3">{t("outcome_title")}</h3>
          <ul className="space-y-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              {t("outcome_1")}
            </li>
            <li className="flex items-start gap-2">
              <Clock className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              {t("outcome_2")}
            </li>
            <li className="flex items-start gap-2">
              <Target className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              {t("outcome_3")}
            </li>
          </ul>
          <div className="mt-6 flex gap-3">
            <Link href="/pricing" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl text-white" style={{ background: "var(--primary)" }}>
              {t("view_offers")}
            </Link>
            <Link href={isLoggedIn ? "/dashboard" : "/auth/register"} prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl" style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}>
              {t("create_account")}
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTranslations("track_page")
  const { slug } = await params
  const track = await getTrack(slug)

  if (!track) {
    return {
      title: t("not_found_title"),
      description: t("not_found_description"),
    }
  }

  const description = track.description ?? t("metadata_description", { track: track.name, job: track.targetJob ?? t("fallback_target_job") })

  return {
    title: `${track.name} | Learning OS`,
    description,
    openGraph: {
      title: `${track.name} | Learning OS`,
      description,
      type: "article",
      locale: "fr_FR",
      url: `${SITE_URL}/track/${slug}`,
    },
  }
}
