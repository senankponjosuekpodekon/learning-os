import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import PromoClient, { type Promo } from "./PromoClient"

export default async function PromoPage() {
  const t = await getTranslations("promo")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/dashboard/promo", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { promo: Promo | null; currentUserId?: string }

  if (!data.promo) {
    return (
      <div className="p-4 md:p-8 text-center" style={{ color: "var(--foreground-muted)" }}>
        <div className="text-4xl mb-4">👥</div>
        <h2 className="text-xl font-bold mb-2" style={{ color: "var(--foreground)" }}>
          {t("not_in_promo_title")}
        </h2>
        <p className="text-sm">{t("not_in_promo_subtitle")}</p>
      </div>
    )
  }

  return <PromoClient promo={data.promo} currentUserId={data.currentUserId ?? ""} />
}
