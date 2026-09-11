import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default async function AdminMarketSkillsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const [skillsRes, domainsRes] = await Promise.all([
    fetch(`${apiUrl}/api/admin/market-skills`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
    fetch(`${apiUrl}/api/catalog/domains`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
  ])
  if (skillsRes.status === 403) redirect("/dashboard")
  if (!skillsRes.ok) redirect("/auth/login")

  const skillsData = (await skillsRes.json()) as { marketSkills: Record<string, unknown>[] }
  const domainsData = (await domainsRes.json().catch(() => ({ domains: [] }))) as { domains: { id: string; name: string }[] }

  const domainOptions = domainsData.domains.map((d) => ({ value: d.id, label: d.name }))

  const fields: FieldSpec[] = [
    { key: "domainId", label: "Domaine", type: "select", required: true, options: domainOptions },
    { key: "name", label: "Compétence", type: "text", required: true },
    { key: "horizon", label: "Horizon", type: "select", options: [
      { value: "NOW", label: "Maintenant" },
      { value: "MONTHS_3_6", label: "3-6 mois" },
      { value: "YEARS_1_2", label: "1-2 ans" },
      { value: "DECLINING", label: "En déclin" },
    ]},
    { key: "demandScore", label: "Score demande (0-100)", type: "number", min: 0, max: 100 },
    { key: "avgSalary", label: "Salaire moyen", type: "text" },
    { key: "isActive", label: "Actif", type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: "Compétence" },
    { key: "domain", label: "Domaine", format: (v) => (v as { name?: string })?.name ?? "-" },
    { key: "horizon", label: "Horizon" },
    { key: "demandScore", label: "Demande" },
    { key: "avgSalary", label: "Salaire" },
    { key: "isActive", label: "Actif", format: (v) => (v ? "Oui" : "Non") },
  ]

  return (
    <AdminCatalogClient
      title="Compétences du marché"
      endpoint="/api/admin/market-skills"
      fields={fields}
      columns={columns}
      initialItems={skillsData.marketSkills}
    />
  )
}
