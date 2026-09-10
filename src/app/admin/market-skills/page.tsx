import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import AdminCatalogClient, { FieldSpec, ColumnSpec } from "../AdminCatalogClient"

export default async function AdminMarketSkillsPage() {
  const session = await auth()
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    redirect("/dashboard")
  }

  const [marketSkills, domains] = await Promise.all([
    db.marketSkill.findMany({
      include: { domain: { select: { name: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    db.domain.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ])

  const domainOptions = domains.map((d) => ({ value: d.id, label: d.name }))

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
      initialItems={marketSkills as unknown as Record<string, unknown>[]}
    />
  )
}
