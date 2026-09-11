import { API_URL as apiUrl } from "@/lib/api"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Clock, Flame, Target, Users, BookOpen, Calendar, Shield } from "lucide-react"
import { CheckoutButton } from "@/components/checkout-button"

const valueProps = [
  {
    icon: Target,
    title: "Objectifs clairs",
    description: "Chaque module est relié à un métier cible, avec compétences et livrables mesurables.",
  },
  {
    icon: Flame,
    title: "Rythme 22h42",
    description: "Deadlines quotidiennes, suivi de sérieux et moulinette automatique.",
  },
  {
    icon: Shield,
    title: "Accompagnement humain",
    description: "Admins, pédagogues, reviewers et entreprises interviennent aux moments clés.",
  },
]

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
  const res = await fetch(`${apiUrl}/api/catalog/tracks/${slug}`, { cache: "no-store" })
  if (!res.ok) return null
  const data = (await res.json()) as { track: Track }
  return data.track
}

export default async function PublicTrackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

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
      url: "https://learning-os.com",
    },
    numberOfCredits: totalModules,
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="border-b" style={{ borderColor: "var(--border)" }}>
        <div className="max-w-6xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] mb-3" style={{ color: "var(--primary)" }}>
              {track.domain.name}
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">{track.name}</h1>
            <p className="text-base lg:text-lg mb-6" style={{ color: "var(--foreground-muted)" }}>
              Objectif : {track.targetJob}. Parcours estimé sur {track.estimatedMonths} mois, avec modules intensifs et
              évaluations automatiques.
            </p>
            <div className="flex flex-wrap gap-3">
              <CheckoutButton
                plan="MONTHLY"
                trackId={track.id}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
                style={{ background: "var(--primary)" }}
              >
                Rejoindre la promo <ArrowRight className="w-4 h-4" />
              </CheckoutButton>
              <Link
                href="/onboarding/entry-test"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
                style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
              >
                Passer le test d&apos;entrée
              </Link>
            </div>
          </div>
          <div className="grid gap-4">
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Durée estimée</div>
              <div className="text-3xl font-bold">{track.estimatedMonths} mois</div>
            </div>
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Modules & exercices</div>
              <div className="text-3xl font-bold">{totalModules} modules · {totalExercises}+ exos</div>
            </div>
            <div className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Salaire moyen visé</div>
              <div className="text-3xl font-bold">{track.averageSalary}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16 grid lg:grid-cols-3 gap-6">
        {valueProps.map((item) => (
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
          <h2 className="text-2xl font-bold">Programme détaillé</h2>
          <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {track.levels.length} niveaux · {totalModules} modules · {totalExercises}+ exercices
          </div>
        </div>
        <div className="space-y-6">
          {track.levels.map((level) => (
            <div key={level.id} className="border rounded-3xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="px-6 py-4 border-b" style={{ borderColor: "var(--border)" }}>
                <div className="text-xs uppercase tracking-wide" style={{ color: "var(--primary)" }}>
                  Niveau {level.order}
                </div>
                <h3 className="text-xl font-semibold">{level.name}</h3>
                <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{level.description}</p>
              </div>
              <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                {level.modules.length === 0 ? (
                  <div className="px-6 py-6 text-sm" style={{ color: "var(--foreground-muted)" }}>
                    Modules en cours de finalisation.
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
                          Compétences
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {module.skills.length === 0 ? (
                            <span className="text-xs" style={{ color: "var(--foreground-muted)" }}>À préciser</span>
                          ) : (
                            module.skills.map((skill) => (
                              <span key={skill.id} className="text-xs px-2 py-1 rounded-full" style={{ background: "var(--surface-2)" }}>
                                {skill.name}
                              </span>
                            ))
                          )}
                        </div>
                        <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                          {module._count.exercises} exercices minimum · {module.durationDays} jours estimés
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
          <h3 className="text-lg font-semibold mb-3">Promos actives</h3>
          {track.promos.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Aucune promo active pour le moment. Inscris-toi pour être averti de la prochaine session.
            </p>
          ) : (
            <div className="space-y-4">
              {track.promos.map((promo) => (
                <div key={promo.id} className="border rounded-2xl px-4 py-3 flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
                  <div>
                    <div className="text-sm font-semibold">{promo.name}</div>
                    <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>
                      Début {promo.startDate ? new Date(promo.startDate).toLocaleDateString("fr-FR") : "bientôt"}
                    </div>
                  </div>
                  <Calendar className="w-4 h-4" style={{ color: "var(--primary)" }} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <h3 className="text-lg font-semibold mb-3">Ce que tu obtiendras</h3>
          <ul className="space-y-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
            <li className="flex items-start gap-2">
              <Users className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              Une promo virtuelle avec chef de promo, forum, leaderboard et notifications temps réel.
            </li>
            <li className="flex items-start gap-2">
              <Clock className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              Deadlines 22h42, scoring de sérieux et GPA recalculé automatiquement.
            </li>
            <li className="flex items-start gap-2">
              <Target className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
              Certificat vérifiable et matching vers les partenaires entreprises.
            </li>
          </ul>
          <div className="mt-6 flex gap-3">
            <Link href="/pricing" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl text-white" style={{ background: "var(--primary)" }}>
              Voir les offres
            </Link>
            <Link href="/auth/register" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl" style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}>
              Créer un compte
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const track = await getTrack(slug)

  if (!track) {
    return {
      title: "Parcours introuvable | Learning OS",
      description: "Le parcours que vous recherchez n'existe pas ou n'est plus disponible.",
    }
  }

  const description =
    track.description ?? `Parcours ${track.name} pour devenir ${track.targetJob ?? "un professionnel"} avec Learning OS.`

  return {
    title: `${track.name} | Learning OS`,
    description,
    openGraph: {
      title: `${track.name} | Learning OS`,
      description,
      type: "article",
      locale: "fr_FR",
      url: `https://learning-os.com/track/${slug}`,
    },
  }
}
