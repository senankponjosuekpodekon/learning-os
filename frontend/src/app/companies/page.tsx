import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Building2, ExternalLink } from "lucide-react"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type Company = {
  id: string
  name: string
  description: string | null
  website: string | null
  jobOffers: {
    id: string
    title: string
    minGpa: number | null
    minSeriousness: number | null
    location: string | null
    contractType: string | null
  }[]
}

export default async function CompaniesPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/companies`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { companies: Company[] }
  const companies = data.companies

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Entreprises partenaires</h1>

      {companies.length === 0 ? (
        <div className="text-center py-12 border rounded-2xl" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <Building2 className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <div className="font-medium">Aucune entreprise partenaire</div>
        </div>
      ) : (
        <div className="space-y-6">
          {companies.map((company) => (
            <div key={company.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-4 mb-2">
                <div className="font-bold text-lg">{company.name}</div>
                {company.website && (
                  <a href={company.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm" style={{ color: "var(--primary)" }}>
                    <ExternalLink className="w-4 h-4" /> Site
                  </a>
                )}
              </div>
              <div className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{company.description}</div>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Offres</h3>
                {company.jobOffers.length === 0 ? (
                  <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>Aucune offre disponible.</div>
                ) : (
                  <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                    {company.jobOffers.map((offer) => (
                      <div key={offer.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-medium">{offer.title}</div>
                          <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{offer.contractType} {offer.location && `· ${offer.location}`} {offer.minGpa && `· GPA min ${offer.minGpa}`}</div>
                        </div>
                        <Link href={`/offers/${offer.id}`} className="text-sm px-4 py-2 rounded-xl text-white font-medium" style={{ background: "var(--primary)" }}>Postuler</Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
