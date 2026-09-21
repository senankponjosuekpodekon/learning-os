import type { Metadata } from "next"
import { apiFetch } from "@/lib/api"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { Building2, ExternalLink } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("companies")
  return {
    title: t("page_title"),
    description: t("page_description"),
  }
}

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
  const t = await getTranslations("companies")
  const res = await apiFetch("/api/companies", { cache: "no-store" })
  if (!res.ok) throw new Error("Impossible de charger les entreprises.")

  const data = (await res.json()) as { companies: Company[] }
  const companies = data.companies

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t("title")}</h1>

      {companies.length === 0 ? (
        <EmptyState
          title={t("empty_title")}
          description={t("empty_description")}
          icon={<Building2 className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
        />
      ) : (
        <div className="space-y-6">
          {companies.map((company) => (
            <div key={company.id} className="border rounded-2xl p-5" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <div className="flex items-center justify-between gap-4 mb-2">
                <div className="font-bold text-lg">{company.name}</div>
                {company.website && (
                  <a href={company.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm" style={{ color: "var(--primary)" }}>
                    <ExternalLink className="w-4 h-4" /> {t("website")}
                  </a>
                )}
              </div>
              <div className="text-sm mb-4" style={{ color: "var(--foreground-muted)" }}>{company.description}</div>
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">{t("offers")}</h3>
                {company.jobOffers.length === 0 ? (
                  <div className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("no_offers")}</div>
                ) : (
                  <div className="divide-y" style={{ borderColor: "var(--border)" }}>
                    {company.jobOffers.map((offer) => (
                      <div key={offer.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm font-medium">{offer.title}</div>
                          <div className="text-xs" style={{ color: "var(--foreground-muted)" }}>{offer.contractType} {offer.location && `· ${offer.location}`} {offer.minGpa && `· GPA min ${offer.minGpa}`}</div>
                        </div>
                        <Link href={`/offers/${offer.id}`} className="text-sm px-4 py-2 rounded-xl text-white font-medium" style={{ background: "var(--primary)" }}>{t("apply")}</Link>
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
