import type { Metadata } from "next"
import { API_URL as apiUrl } from "@/lib/api"
import Link from "next/link"
import { Building2, MapPin, Clock, GraduationCap } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export const metadata: Metadata = {
  title: "Offres d'alternance et de stage",
  description: "Parcours les offres d'alternance et de stage proposées par les entreprises partenaires de Learning OS.",
}

type Offer = {
  id: string
  title: string
  description: string
  location: string | null
  contractType: string | null
  durationMonths: number | null
  minGpa: number | null
  minSeriousness: number | null
  company: { name: string }
}

export default async function OffersPage() {
  const res = await fetch(`${apiUrl}/api/offers`, { cache: "no-store" })
  const data = (await res.json()) as { offers: Offer[] }
  const offers = data.offers

  if (offers.length === 0) {
    return (
      <main className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
        <div className="max-w-5xl mx-auto">
          <EmptyState
            title="Aucune offre disponible"
            description="Les entreprises partenaires n&apos;ont pas encore publié d&apos;offres."
            icon={<Building2 className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Offres d&apos;alternance / stage</h1>
        <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
          Postule aux opportunités proposées par nos entreprises partenaires.
        </p>

        <div className="space-y-4">
          {offers.map((offer) => (
            <Link
              key={offer.id}
              href={`/offers/${offer.id}`}
              className="block border rounded-2xl p-5 transition-all hover:opacity-90"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-bold text-lg">{offer.title}</div>
                  <div className="text-sm" style={{ color: "var(--primary)" }}>{offer.company.name}</div>
                </div>
                <div className="text-xs px-2 py-1 rounded-full border" style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}>
                  {offer.contractType ?? "Stage / Alternance"}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mt-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                {offer.location && (
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {offer.location}</span>
                )}
                {offer.durationMonths && (
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {offer.durationMonths} mois</span>
                )}
                {(offer.minGpa || offer.minSeriousness) && (
                  <span className="flex items-center gap-1"><GraduationCap className="w-3 h-3" />
                    {offer.minGpa ? `GPA ${offer.minGpa}` : ""}
                    {offer.minGpa && offer.minSeriousness ? " · " : ""}
                    {offer.minSeriousness ? `Sérieux ${offer.minSeriousness}` : ""}
                  </span>
                )}
              </div>

              <p className="text-sm mt-3 line-clamp-2" style={{ color: "var(--foreground-muted)" }}>{offer.description}</p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  )
}
