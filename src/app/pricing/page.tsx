import Link from "next/link"
import { CheckCircle2, Zap, Shield, Award, ChevronRight } from "lucide-react"
import PricingClient from "./PricingClient"
import { db } from "@/lib/db"

const features = [
  "Accès à tous les modules publiés",
  "Correction automatique (Moulinette)",
  "Review IA après chaque soumission",
  "Promo virtuelle + forum",
  "GPA + Score de sérieux en temps réel",
  "Certificat PDF vérifiable à la fin",
  "Support pédagogique inclus",
]

export default async function PricingPage() {
  const tracks = await db.track.findMany({
    where: { isPublished: true },
    include: { domain: true },
    orderBy: { name: "asc" },
  })

  return (
    <div className="min-h-screen py-12 md:py-20 px-4 md:px-6" style={{ background: "var(--background)" }}>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-medium px-4 py-2 rounded-full mb-6"
            style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
            <Zap className="w-3.5 h-3.5" /> Accès complet à la plateforme
          </div>
          <h1 className="text-4xl font-bold mb-4">Simple, transparent</h1>
          <p className="text-lg" style={{ color: "var(--foreground-muted)" }}>
            Un seul abonnement, tous les parcours, toute l&apos;IA.
          </p>
        </div>

        {/* Cards */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          {/* Mensuel */}
          <PricingClient
            plan="MONTHLY"
            price="49"
            period="/ mois"
            label="Mensuel"
            description="Idéal pour tester la plateforme"
            tracks={JSON.parse(JSON.stringify(tracks))}
          />

          {/* Annuel */}
          <PricingClient
            plan="ANNUAL"
            price="399"
            period="/ an"
            label="Annuel"
            description="Économisez 189 € vs mensuel"
            badge="− 32 %"
            tracks={JSON.parse(JSON.stringify(tracks))}
          />
        </div>

        {/* Features */}
        <div className="border rounded-2xl p-5 md:p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2 mb-6">
            <Shield className="w-5 h-5" style={{ color: "var(--primary)" }} />
            <h2 className="font-semibold">Inclus dans les deux formules</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {features.map((f) => (
              <div key={f} className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" style={{ color: "var(--success)" }} />
                {f}
              </div>
            ))}
          </div>
        </div>

        {/* Certificat */}
        <div className="mt-8 border rounded-2xl p-4 md:p-6 flex items-start gap-4"
          style={{ background: "rgba(99,102,241,0.04)", borderColor: "rgba(99,102,241,0.2)" }}>
          <Award className="w-8 h-8 flex-shrink-0 mt-1" style={{ color: "var(--primary)" }} />
          <div>
            <div className="font-semibold mb-1">Certificat automatique à la fin du parcours</div>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Généré automatiquement dès que ton GPA dépasse 14/20.
              Vérifiable publiquement avec un code unique.
            </p>
          </div>
        </div>

        <div className="text-center mt-10">
          <Link href="/domains" className="inline-flex items-center gap-2 text-sm"
            style={{ color: "var(--foreground-muted)" }}>
            Explorer les parcours gratuits <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
