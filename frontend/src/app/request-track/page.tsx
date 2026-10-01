import { apiFetch } from "@/lib/api"
import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Sparkles } from "lucide-react"
import RequestTrackClient from "./RequestTrackClient"

export async function generateMetadata() {
  const t = await getTranslations("request_track")
  return {
    title: t("metadata_title"),
    description: t("metadata_description"),
  }
}

type Domain = { id: string; name: string }

export default async function RequestTrackPage() {
  // POST /api/track-requests exige un token — les visiteurs anonymes sont
  // renvoyés vers le login plutôt que de remplir un formulaire voué au 401.
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login?redirectTo=/request-track")

  const t = await getTranslations("request_track")
  const res = await apiFetch("/api/catalog/domains", { cache: "no-store" })
  const data = (await res.json().catch(() => ({}))) as { domains?: Domain[] }
  const domains = data.domains ?? []

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <div className="max-w-2xl mx-auto px-4 md:px-6 py-8 md:py-12">
        <div className="mb-8 text-center">
          <div
            className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full mb-4"
            style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t("badge")}
          </div>
          <h1 className="text-2xl md:text-3xl font-bold mb-3">{t("title")}</h1>
          <p className="text-sm md:text-base max-w-lg mx-auto" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle")}
          </p>
        </div>

        <RequestTrackClient domains={domains} />
      </div>
    </div>
  )
}
