import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ApplyButton } from "./ApplyButton"
import { Building2, MapPin, Clock, GraduationCap, ArrowLeft } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Offer = {
  id: string
  title: string
  description: string
  requirements: string | null
  location: string | null
  contractType: string | null
  durationMonths: number | null
  minGpa: number | null
  minSeriousness: number | null
  company: { name: string; logoUrl: string | null }
}

export default async function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const token = (await cookies()).get("auth-token")?.value

  const res = await fetch(`${apiUrl}/api/offers/${id}`, {
    headers: token ? { Cookie: `auth-token=${token}` } : {},
    cache: "no-store",
  })
  if (!res.ok) notFound()
  const data = (await res.json()) as { offer: Offer; hasApplied: boolean }
  const offer = data.offer

  return (
    <main className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
      <div className="max-w-3xl mx-auto">
        <Link href="/offers" className="inline-flex items-center gap-2 text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
          <ArrowLeft className="w-4 h-4" /> Toutes les offres
        </Link>

        <div className="border rounded-2xl p-6 md:p-8" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h1 className="text-2xl font-bold">{offer.title}</h1>
              <div className="flex items-center gap-2 text-sm mt-1" style={{ color: "var(--primary)" }}>
                <Building2 className="w-4 h-4" />
                {offer.company.name}
              </div>
            </div>
            {offer.company.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={offer.company.logoUrl} alt="" className="w-12 h-12 rounded-lg object-cover" />
            )}
          </div>

          <div className="flex flex-wrap gap-4 text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
            {offer.location && (
              <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {offer.location}</span>
            )}
            {offer.durationMonths && (
              <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {offer.durationMonths} mois</span>
            )}
            {offer.contractType && (
              <span className="px-2 py-0.5 rounded-full text-xs border" style={{ borderColor: "var(--border)" }}>{offer.contractType}</span>
            )}
            {(offer.minGpa || offer.minSeriousness) && (
              <span className="flex items-center gap-1"><GraduationCap className="w-4 h-4" />
                {offer.minGpa ? `GPA min ${offer.minGpa}` : ""}
                {offer.minGpa && offer.minSeriousness ? " · " : ""}
                {offer.minSeriousness ? `Sérieux min ${offer.minSeriousness}` : ""}
              </span>
            )}
          </div>

          <div className="max-w-none mb-8">
            <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--foreground)" }}>{offer.description}</p>
          </div>

          {offer.requirements && (
            <div className="mb-8">
              <h2 className="text-sm font-semibold mb-2">Prérequis</h2>
              <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{offer.requirements}</p>
            </div>
          )}

          <ApplyButton offerId={offer.id} hasApplied={data.hasApplied} isLoggedIn={Boolean(token)} />
        </div>
      </div>
    </main>
  )
}
