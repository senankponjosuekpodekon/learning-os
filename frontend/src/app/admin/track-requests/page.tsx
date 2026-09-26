import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { Inbox } from "lucide-react"
import TrackRequestsClient, { type TrackRequestDto } from "./TrackRequestsClient"

export default async function AdminTrackRequestsPage() {
  const t = await getTranslations("admin_track_requests")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/track-requests", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { requests: TrackRequestDto[] }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full w-fit mb-4"
          style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
          <Inbox className="w-3.5 h-3.5" /> {t("badge")}
        </div>
        <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {t("subtitle")}
        </p>
      </div>
      <TrackRequestsClient initialRequests={data.requests} />
    </div>
  )
}
