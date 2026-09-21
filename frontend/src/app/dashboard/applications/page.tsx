import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import ApplicationsClient from "./ApplicationsClient"

export async function generateMetadata() {
  const t = await getTranslations("applications")
  return { title: t("metadata_title") }
}

export type Application = {
  id: string
  status: string
  notes: string | null
  createdAt: string
  updatedAt: string
  jobOffer: {
    id: string
    title: string
    location: string | null
    contractType: string | null
    company: { id: string; name: string; logoUrl: string | null }
  }
}

export default async function ApplicationsPage() {
  const t = await getTranslations("applications")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/offers/applications/mine", token)
  const data = res.ok
    ? ((await res.json()) as { kanban: Record<string, Application[]>; total: number })
    : { kanban: {}, total: 0 }

  return (
    <main className="p-4 md:p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle", { count: data.total })}
      </p>
      <ApplicationsClient initialKanban={data.kanban} />
    </main>
  )
}
