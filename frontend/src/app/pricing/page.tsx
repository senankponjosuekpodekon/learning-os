import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, Zap, Shield, Award, ChevronRight } from "lucide-react"
import { CheckoutButton } from "@/components/checkout-button"

export const metadata: Metadata = {
  title: "Tarifs",
  description: "Abonnement simple et transparent à Learning OS : accès illimité aux parcours, correction automatique, communauté et certificat.",
}

const features = [
  "Accès à tous les modules publiés",
  "Correction automatique (Moulinette)",
  "Review IA après chaque soumission",
  "Promo virtuelle + forum",
  "GPA + Score de sérieux en temps réel",
  "Certificat PDF vérifiable à la fin",
  "Support pédagogique inclus",
]

const plans = [
  {
    label: "Mensuel",
    plan: "MONTHLY" as const,
    price: "49",
    period: "/ mois",
    description: "Idéal pour tester la plateforme",
  },
  {
    label: "Annuel",
    plan: "ANNUAL" as const,
    price: "399",
    period: "/ an",
    description: "Économisez 189 € vs mensuel",
    badge: "− 32 %",
  },
]

export default function PricingPage() {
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
          {plans.map((plan) => (
            <div
              key={plan.label}
              className="relative border rounded-2xl p-6 md:p-8"
              style={{ background: "var(--surface)", borderColor: plan.badge ? "rgba(99,102,241,0.4)" : "var(--border)" }}
            >
              {plan.badge && (
                <span
                  className="absolute -top-3 right-6 text-xs font-semibold px-3 py-1 rounded-full text-white"
                  style={{ background: "var(--primary)" }}
                >
                  {plan.badge}
                </span>
              )}
              <div className="text-sm font-medium mb-1" style={{ color: "var(--foreground-muted)" }}>{plan.label}</div>
              <div className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{plan.description}</div>
              <div className="flex items-end gap-1 mb-6">
                <span className="text-4xl font-bold">{plan.price}</span>
                <span className="text-sm mb-1" style={{ color: "var(--foreground-muted)" }}>{plan.period}</span>
              </div>
              <CheckoutButton
                plan={plan.plan}
                className="block w-full text-center text-white px-6 py-3 rounded-xl font-semibold text-sm transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{ background: "var(--primary)" }}
              >
                Commencer
              </CheckoutButton>
            </div>
          ))}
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
