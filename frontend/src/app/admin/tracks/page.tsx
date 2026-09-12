import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

export default async function AdminTracksPage() {
  const t = await getTranslations("admin_tracks")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const [tracksRes, domainsRes] = await Promise.all([
    apiFetchServer("/api/admin/tracks", token),
    apiFetchServer("/api/catalog/domains", token),
  ])
  if (tracksRes.status === 403) redirect("/dashboard")
  if (!tracksRes.ok) redirect("/auth/login")

  const tracksData = (await tracksRes.json()) as { tracks: Record<string, unknown>[] }
  const domainsData = (await domainsRes.json().catch(() => ({ domains: [] }))) as { domains: { id: string; name: string }[] }

  const domainOptions = domainsData.domains.map((d) => ({ value: d.id, label: d.name }))

  const fields: FieldSpec[] = [
    { key: "domainId", label: t("domain"), type: "select", required: true, options: domainOptions },
    { key: "name", label: t("name"), type: "text", required: true },
    { key: "slug", label: t("slug"), type: "text", required: true },
    { key: "description", label: t("description"), type: "textarea", required: true },
    { key: "targetJob", label: t("target_job"), type: "text" },
    { key: "estimatedMonths", label: t("estimated_months"), type: "number", min: 1 },
    { key: "averageSalary", label: t("avg_salary"), type: "text" },
    { key: "language", label: t("language"), type: "select", options: [
      { value: "FR", label: t("language_FR") },
      { value: "EN", label: t("language_EN") },
    ]},
    { key: "mode", label: t("mode"), type: "select", options: [
      { value: "CLASSIC", label: t("mode_CLASSIC") },
      { value: "AI_GENERATED", label: t("mode_AI_GENERATED") },
    ]},
    { key: "trackType", label: t("track_type"), type: "select", options: [
      { value: "FULL_RECONVERSION", label: t("type_FULL_RECONVERSION") },
      { value: "SPECIALIZATION", label: t("type_SPECIALIZATION") },
      { value: "UPSKILLING", label: t("type_UPSKILLING") },
    ]},
    { key: "minGpaForStage", label: t("min_gpa_stage"), type: "number", min: 0, max: 20, step: 0.5 },
    { key: "minGpaForCert", label: t("min_gpa_cert"), type: "number", min: 0, max: 20, step: 0.5 },
    { key: "isPublished", label: t("published"), type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: t("name") },
    { key: "slug", label: t("slug") },
    { key: "domain", label: t("domain"), format: (v) => (v as { name?: string })?.name ?? "-" },
    { key: "estimatedMonths", label: t("estimated_months") },
    { key: "mode", label: t("mode") },
    { key: "trackType", label: t("track_type") },
    { key: "isPublished", label: t("published"), format: (v) => (v ? "Oui" : "Non") },
  ]

  return (
    <AdminCatalogClient
      title={t("title")}
      endpoint="/api/admin/tracks"
      fields={fields}
      columns={columns}
      initialItems={tracksData.tracks}
    />
  )
}
