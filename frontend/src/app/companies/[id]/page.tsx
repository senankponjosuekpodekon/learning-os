import type { Metadata } from "next"
import { apiFetch } from "@/lib/api"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Building2, ExternalLink, MapPin, Briefcase } from "lucide-react"

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const t = await getTranslations("companies")
  const res = await apiFetch(`/api/companies/${id}`, { cache: "no-store" })
  if (!res.ok) return { title: t("detail_title") }
  const data = (await res.json()) as { company: { name: string } }
  return { title: `${data.company.name} — ${t("detail_title")}` }
}

type CompanyDetail = {
  company: {
    id: string
    name: string
    description: string | null
    website: string | null
    logoUrl: string | null
    jobOffers: {
      id: string
      title: string
      description: string
      requirements: string | null
      location: string | null
      contractType: string | null
      durationMonths: number | null
      minGpa: number | null
      minSeriousness: number | null
      status: string
    }[]
  }
}

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("companies")
  const { id } = await params
  const res = await apiFetch(`/api/companies/${id}`, { cache: "no-store" })
  if (!res.ok) notFound()

  const data = (await res.json()) as CompanyDetail
  const { company } = data

  const openOffers = company.jobOffers.filter((o) => o.status === "OPEN")

  return (
    <main className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="flex items-start gap-4 mb-6">
        {company.logoUrl ? (
          <img src={company.logoUrl} alt={company.name} className="w-16 h-16 rounded-xl object-cover" />
        ) : (
          <div className="w-16 h-16 rounded-xl flex items-center justify-center" style={{ background: "var(--surface-2)" }}>
            <Building2 className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{company.name}</h1>
          {company.website && (
            <a href={company.website} target="_blank" rel="noopener noreferrer" className="text-sm flex items-center gap-1" style={{ color: "var(--primary)" }}>
              <ExternalLink className="w-3 h-3" /> {t("website_link")}
            </a>
          )}
        </div>
      </div>

      <p className="text-base mb-8" style={{ color: "var(--foreground-muted)" }}>{company.description}</p>

      <section>
        <h2 className="text-lg font-semibold mb-4">{t("available_offers")}</h2>
        {openOffers.length === 0 ? (
          <p style={{ color: "var(--foreground-muted)" }}>{t("no_open_offers")}</p>
        ) : (
          <div className="space-y-4">
            {openOffers.map((offer) => (
              <div key={offer.id} className="rounded-2xl p-5" style={{ background: "var(--surface)", border: "1px solid var(--border)" }}>
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div className="font-semibold">{offer.title}</div>
                  <Link href={`/offers/${offer.id}`} className="text-sm px-4 py-2 rounded-xl text-white font-medium shrink-0" style={{ background: "var(--primary)" }}>
                    {t("apply")}
                  </Link>
                </div>
                <div className="text-sm mb-3" style={{ color: "var(--foreground-muted)" }}>{offer.description}</div>
                <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                  {offer.contractType && <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" /> {t("contract_type_label")} {offer.contractType}</span>}
                  {offer.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {t("location_label")} {offer.location}</span>}
                  {offer.durationMonths && <span>{t("duration_months", { count: offer.durationMonths })}</span>}
                  {offer.minGpa !== null && <span>{t("gpa_min", { score: offer.minGpa })}</span>}
                  {offer.minSeriousness !== null && <span>{t("seriousness_min", { score: offer.minSeriousness })}</span>}
                </div>
                {offer.requirements && (
                  <div className="mt-3 text-xs" style={{ color: "var(--foreground-muted)" }}><strong>{t("requirements_label")}</strong> {offer.requirements}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
