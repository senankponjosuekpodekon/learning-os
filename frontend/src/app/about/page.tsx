import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, Sparkles, Shield, Users, Flame, Globe, ArrowRight, Play } from "lucide-react"

export const metadata: Metadata = {
  title: "À propos | Learning OS",
  description:
    "Learning OS est une plateforme de reconversion autonome mêlant IA générative, GPA et Seriousness Score pour propulser des promos vers l'emploi.",
  alternates: {
    canonical: "https://learning-os.com/about",
  },
  authors: [{ name: "Learning OS" }],
  openGraph: {
    title: "À propos de Learning OS",
    description:
      "Découvrez la vision Learning OS : moteur pédagogique, IA générative et écosystème entreprises pour une reconversion pilotée par données.",
    type: "website",
    locale: "fr_FR",
    url: "https://learning-os.com/about",
  },
}

const milestones = [
  {
    title: "Phase 1 – Moteur pédagogique",
    description: "Modules, moulinette, GPA, serious score, certificats.",
    status: "done",
    date: "Q3 2026",
  },
  {
    title: "Phase 2 – IA générative",
    description: "Parcours personnalisés, briefs auto, review IA avancée.",
    status: "in-progress",
    date: "Q4 2026",
  },
  {
    title: "Phase 3 – Écosystème entreprises",
    description: "Matching offres, partenaires, dashboard entreprises.",
    status: "upcoming",
    date: "2027",
  },
]

const stats = [
  { value: "+120", label: "modules générés" },
  { value: "92%", label: "apprenants actifs chaque semaine" },
  { value: "4 rôles", label: "Admin · Reviewer · Pédagogue · Entreprise" },
]

const pillars = [
  {
    icon: Shield,
    title: "Exigence",
    description: "Deadlines 22h42, moulinette stricte, notation transparente.",
  },
  {
    icon: Sparkles,
    title: "IA au service de la pédagogie",
    description: "Questions de review, feedback oral, generation de briefs modulaires.",
  },
  {
    icon: Users,
    title: "Communauté",
    description: "Promo virtuelle, forum, classement, chef de promo, events.",
  },
]

const leadership = [
  {
    role: "Pédagogie",
    content: "Design des modules, standards de correction, accompagnement humain à 4 niveaux d&apos;intervention.",
  },
  {
    role: "Entreprise",
    content: "Matching GPA, offres de stage/emploi, suivi partenaire en temps réel.",
  },
  {
    role: "Apprenant",
    content: "Parcours autonome, IA coach, analytics personnels, certificats vérifiables.",
  },
]

export default function AboutPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Learning OS",
    url: "https://learning-os.com",
    description:
      "Learning OS est une plateforme de reconversion autonome mêlant IA générative, GPA et Seriousness Score.",
    foundingDate: "2026",
    sameAs: ["https://www.linkedin.com/company/learning-os"],
    slogan: "Reconversion autonome inspirée de la Coding Academy",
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
                Learning OS
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold leading-tight mb-4">
                Une plateforme de reconversion autonome, inspirée par l&apos;esprit Coding Academy.
              </h1>
              <p className="text-base lg:text-lg mb-8" style={{ color: "var(--foreground-muted)" }}>
                Nous combinons IA générative, métriques académiques (GPA, Seriousness score) et accompagnement humain pour
                propulser des promos entières vers l&apos;emploi.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/auth/register"
                  prefetch
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white"
                  style={{ background: "var(--primary)" }}
                >
                  Commencer maintenant <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/pricing"
                  prefetch
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
                  style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}
                >
                  Voir les parcours <Play className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="grid gap-4">
              {stats.map((stat) => (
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
        {pillars.map((pillar) => (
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
            <p className="text-xs uppercase tracking-[0.3em] mb-3" style={{ color: "var(--primary)" }}>Timeline</p>
            <h2 className="text-2xl font-bold mb-4">Notre roadmap</h2>
            <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
              Dès 2026, nous avons fixé trois phases pour livrer une expérience complète : moteur pédagogique robuste, IA générative, puis un écosystème entreprises et alumni.
            </p>
            <div className="space-y-4">
              {milestones.map((milestone) => (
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
            <h3 className="text-lg font-semibold">Rôles & gouvernance</h3>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Chaque promo dispose d&apos;un leader identifié et d&apos;un suivi multi-rôle : admins orchestrent, pédagogues accompagnent, reviewers évaluent, entreprises recrutent.
            </p>
            {leadership.map((item) => (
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
            <h3 className="text-lg font-semibold mb-3">Engagement apprenant</h3>
            <ul className="space-y-3 text-sm" style={{ color: "var(--foreground-muted)" }}>
              <li className="flex items-start gap-2">
                <Flame className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
                Deadline quotidienne à 22h42, avec tracking de la régularité.
              </li>
              <li className="flex items-start gap-2">
                <Globe className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
                Forum, leaderboard et notifications temps réel.
              </li>
              <li className="flex items-start gap-2">
                <Shield className="w-4 h-4 mt-0.5" style={{ color: "var(--primary)" }} />
                Certificat automatique signé + page `/verify/[code]` (à venir) pour preuve publique.
              </li>
            </ul>
          </div>
          <div className="border rounded-3xl p-6" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <h3 className="text-lg font-semibold mb-3">Prêts à rejoindre la promo ?</h3>
            <p className="text-sm mb-5" style={{ color: "var(--foreground-muted)" }}>
              Nous ouvrons régulièrement des sessions. Passe le test d&apos;entrée, choisis ton mode (classique ou IA génératif) et commence à builder ton portfolio.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/onboarding/entry-test" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl text-white" style={{ background: "var(--primary)" }}>
                Passer le test d&apos;entrée
              </Link>
              <Link href="/domains" prefetch className="text-sm font-medium px-4 py-2.5 rounded-xl" style={{ border: "1px solid var(--border)", color: "var(--foreground)" }}>
                Voir les domaines
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
