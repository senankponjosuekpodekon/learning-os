import { apiFetch } from "@/lib/api"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { Building2, MapPin, Clock, GraduationCap, Sparkles, ArrowRight } from "lucide-react"
import { EmptyState } from "@/components/empty-state"

export async function generateMetadata() {
  const t = await getTranslations("offers_page")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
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
  const t = await getTranslations("offers_page")
  const res = await apiFetch("/api/offers", { cache: "no-store" })
  const data = (await res.json()) as { offers: Offer[] }
  const offers = data.offers

  if (offers.length === 0) {
    return (
      <main className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
        <div className="max-w-5xl mx-auto">
          <EmptyState
            title={t("empty_title")}
            description={t("empty_description")}
            icon={<Building2 className="w-8 h-8" style={{ color: "var(--foreground-muted)" }} />}
          />
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen p-4 md:p-8" style={{ background: "var(--background)" }}>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
        <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
          {t("subtitle")}
        </p>

        {/* CTA acquisition : visiteur jobboard → outils IA gratuits → upsell parcours */}
        <Link
          href="/dashboard/job-search"
          className="flex items-center gap-4 rounded-2xl p-5 mb-6 transition-all hover:scale-[1.005]"
          style={{ background: "linear-gradient(135deg, rgba(99,102,241,0.12), rgba(14,165,233,0.06))", border: "1px solid rgba(99,102,241,0.25)" }}
        >
          <Sparkles className="w-6 h-6 flex-shrink-0" style={{ color: "var(--primary)" }} />
          <div className="flex-1">
            <p className="font-semibold text-sm">{t("tools_cta_title")}</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--foreground-muted)" }}>{t("tools_cta_description")}</p>
          </div>
          <ArrowRight className="w-4 h-4 flex-shrink-0" style={{ color: "var(--primary)" }} />
        </Link>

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
                  {offer.contractType ?? t("default_contract")}
                </div>
              </div>

              <div className="flex flex-wrap gap-4 mt-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                {offer.location && (
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {offer.location}</span>
                )}
                {offer.durationMonths && (
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {t("month", { count: offer.durationMonths })}</span>
                )}
                {(offer.minGpa || offer.minSeriousness) && (
                  <span className="flex items-center gap-1"><GraduationCap className="w-3 h-3" />
                    {offer.minGpa ? t("gpa_label", { value: offer.minGpa }) : ""}
                    {offer.minGpa && offer.minSeriousness ? " · " : ""}
                    {offer.minSeriousness ? t("seriousness_label", { value: offer.minSeriousness }) : ""}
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
