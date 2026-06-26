import Link from "next/link"
import { ArrowRight, BookOpen, Award, Users, TrendingUp, Zap, Shield } from "lucide-react"

const sectors = [
  { icon: "💻", label: "Digital & Tech", count: "12 parcours", color: "from-indigo-500/20 to-indigo-600/5" },
  { icon: "🏭", label: "Industrie & Automates", count: "6 parcours", color: "from-orange-500/20 to-orange-600/5" },
  { icon: "✈️", label: "Aéronautique", count: "4 parcours", color: "from-sky-500/20 to-sky-600/5" },
  { icon: "⚡", label: "Énergie & Environnement", count: "5 parcours", color: "from-green-500/20 to-green-600/5" },
  { icon: "🏥", label: "Santé & Médical", count: "3 parcours", color: "from-red-500/20 to-red-600/5" },
  { icon: "📦", label: "Logistique & Supply Chain", count: "4 parcours", color: "from-yellow-500/20 to-yellow-600/5" },
]

const stats = [
  { value: "94%", label: "Taux d'insertion" },
  { value: "3–12", label: "Mois pour changer de vie" },
  { value: "+35%", label: "Augmentation de salaire moyenne" },
  { value: "4.8/5", label: "Satisfaction apprenants" },
]

const features = [
  {
    icon: <Zap className="w-5 h-5 text-indigo-400" />,
    title: "Correction automatique",
    desc: "La Moulinette analyse tes livrables en temps réel. Feedback immédiat, pas d'attente.",
  },
  {
    icon: <Users className="w-5 h-5 text-sky-400" />,
    title: "Promo synchronisée",
    desc: "Tu avances au même rythme que ta promo. Entraide réelle, deadline commune : 22h42.",
  },
  {
    icon: <Award className="w-5 h-5 text-amber-400" />,
    title: "Certificat vérifiable",
    desc: "Code unique contrôlable par n'importe quel employeur. Une preuve, pas un badge.",
  },
  {
    icon: <TrendingUp className="w-5 h-5 text-emerald-400" />,
    title: "Compétences marché",
    desc: "Parcours construits sur les besoins réels : maintenant, dans 3 mois, demain.",
  },
  {
    icon: <BookOpen className="w-5 h-5 text-blue-400" />,
    title: "Test de positionnement",
    desc: "On détecte ton niveau réel. Tu ne repars pas de zéro si tu as déjà de l'expérience.",
  },
  {
    icon: <Shield className="w-5 h-5 text-violet-400" />,
    title: "Finançable CPF / OPCO",
    desc: "La majorité de nos apprenants ne paient pas de leur poche. On t'accompagne.",
  },
]

export default function HomePage() {
  return (
    <div className="min-h-screen" style={{ background: "var(--background)", color: "var(--foreground)" }}>
      {/* Navbar */}
      <nav className="border-b sticky top-0 z-50 backdrop-blur-md" style={{ borderColor: "var(--border)", background: "rgba(15,15,26,0.85)" }}>
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "var(--primary)" }}>
              <span className="text-white font-bold text-sm">L</span>
            </div>
            <span className="font-bold text-lg">Learning OS</span>
          </div>
          <div className="hidden md:flex items-center gap-8 text-sm" style={{ color: "var(--foreground-muted)" }}>
            <Link href="/domains" className="hover:text-white transition-colors">Parcours</Link>
            <Link href="/about" className="hover:text-white transition-colors">Notre approche</Link>
            <Link href="/pricing" className="hover:text-white transition-colors">Tarifs</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/auth/login" className="text-sm transition-colors" style={{ color: "var(--foreground-muted)" }}>
              Connexion
            </Link>
            <Link
              href="/auth/register"
              className="text-sm text-white px-4 py-2 rounded-lg transition-colors font-medium"
              style={{ background: "var(--primary)" }}
            >
              Commencer
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse at top, rgba(99,102,241,0.1) 0%, transparent 60%)" }} />
        <div className="max-w-7xl mx-auto px-6 py-28 md:py-40 text-center relative">
          <div className="inline-flex items-center gap-2 border rounded-full px-4 py-1.5 text-xs mb-8" style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--success)" }} />
            Promos Septembre 2026 ouvertes
          </div>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
            Change de métier.<br />
            <span style={{ color: "var(--primary)" }}>Pas de diplôme requis.</span>
          </h1>
          <p className="text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            Learning OS est la première plateforme de reconversion professionnelle avec
            correction automatique en temps réel, promo synchronisée, et certificat vérifiable
            par les employeurs.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/domains"
              className="inline-flex items-center gap-2 text-white px-8 py-4 rounded-xl font-semibold text-base transition-opacity hover:opacity-90"
              style={{ background: "var(--primary)" }}
            >
              Voir les parcours <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 border px-8 py-4 rounded-xl font-semibold text-base transition-colors hover:opacity-80"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              Comment ça marche
            </Link>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y" style={{ borderColor: "var(--border)", background: "rgba(26,26,46,0.5)" }}>
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <div className="text-3xl md:text-4xl font-bold mb-1" style={{ color: "var(--primary)" }}>{stat.value}</div>
              <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Secteurs */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Quel est ton secteur cible ?</h2>
          <p className="text-lg max-w-xl mx-auto" style={{ color: "var(--foreground-muted)" }}>
            Du digital à l&apos;aéronautique — des parcours construits sur les besoins réels du marché.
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
              <div className="text-3xl mb-3">{sector.icon}</div>
              <div className="font-semibold mb-1">{sector.label}</div>
              <div className="text-sm flex items-center justify-between" style={{ color: "var(--foreground-muted)" }}>
                {sector.count}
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
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Ce qui nous différencie</h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: "var(--foreground-muted)" }}>
              Pas un MOOC. Pas un bootcamp classique. Un système de reconversion rigoureux.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="border rounded-xl p-6 transition-colors" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-4" style={{ background: "var(--surface-2)" }}>
                  {f.icon}
                </div>
                <h3 className="font-semibold mb-2">{f.title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="border rounded-2xl p-12 md:p-16" style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.15), rgba(14,165,233,0.08))", borderColor: "rgba(99,102,241,0.2)" }}>
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Prêt à changer de vie ?</h2>
          <p className="text-lg mb-8 max-w-lg mx-auto" style={{ color: "var(--foreground-muted)" }}>
            Commence par le test de positionnement gratuit — 45 minutes pour savoir où tu en es
            et quel parcours te correspond.
          </p>
          <Link
            href="/domains"
            className="inline-flex items-center gap-2 text-white px-10 py-4 rounded-xl font-semibold text-base transition-opacity hover:opacity-90"
            style={{ background: "var(--primary)" }}
          >
            Démarrer gratuitement <ArrowRight className="w-4 h-4" />
          </Link>
          <p className="text-xs mt-4" style={{ color: "var(--foreground-muted)" }}>
            Finançable CPF · OPCO · Sans engagement initial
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
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>© 2026 Learning OS. Tous droits réservés.</p>
          <div className="flex gap-6 text-sm" style={{ color: "var(--foreground-muted)" }}>
            <Link href="/legal" className="hover:text-white transition-colors">Mentions légales</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Confidentialité</Link>
            <Link href="/contact" className="hover:text-white transition-colors">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
