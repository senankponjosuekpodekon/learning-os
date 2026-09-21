import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

export default async function AdminMarketSkillsPage() {
  const t = await getTranslations("admin_market_skills")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const [skillsRes, domainsRes] = await Promise.all([
    apiFetchServer("/api/admin/market-skills", token),
    apiFetchServer("/api/catalog/domains", token),
  ])
  if (skillsRes.status === 403) redirect("/dashboard")
  if (!skillsRes.ok) redirect("/auth/login")

  const skillsData = (await skillsRes.json()) as { marketSkills: Record<string, unknown>[] }
  const domainsData = (await domainsRes.json().catch(() => ({ domains: [] }))) as { domains: { id: string; name: string }[] }

  const domainOptions = domainsData.domains.map((d) => ({ value: d.id, label: d.name }))

  const fields: FieldSpec[] = [
    { key: "domainId", label: t("domain"), type: "select", required: true, options: domainOptions },
    { key: "name", label: t("name"), type: "text", required: true },
    { key: "horizon", label: t("horizon"), type: "select", options: [
      { value: "NOW", label: t("horizon_NOW") },
      { value: "MONTHS_3_6", label: t("horizon_MONTHS_3_6") },
      { value: "YEARS_1_2", label: t("horizon_YEARS_1_2") },
      { value: "DECLINING", label: t("horizon_DECLINING") },
    ]},
    { key: "demandScore", label: t("demand_score"), type: "number", min: 0, max: 100 },
    { key: "avgSalary", label: t("avg_salary"), type: "text" },
    { key: "isActive", label: t("active"), type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: t("name") },
    { key: "domain", label: t("domain"), format: (v) => (v as { name?: string })?.name ?? "-" },
    { key: "horizon", label: t("horizon") },
    { key: "demandScore", label: t("demand_score") },
    { key: "avgSalary", label: t("avg_salary") },
    { key: "isActive", label: t("active"), format: (v) => (v ? "Oui" : "Non") },
  ]

  return (
    <AdminCatalogClient
      title={t("title")}
      endpoint="/api/admin/market-skills"
      fields={fields}
      columns={columns}
      initialItems={skillsData.marketSkills}
    />
  )
}
