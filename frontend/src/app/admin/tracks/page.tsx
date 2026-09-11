import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default async function AdminTracksPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const [tracksRes, domainsRes] = await Promise.all([
    fetch(`${apiUrl}/api/admin/tracks`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
    fetch(`${apiUrl}/api/catalog/domains`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }),
  ])
  if (tracksRes.status === 403) redirect("/dashboard")
  if (!tracksRes.ok) redirect("/auth/login")

  const tracksData = (await tracksRes.json()) as { tracks: Record<string, unknown>[] }
  const domainsData = (await domainsRes.json().catch(() => ({ domains: [] }))) as { domains: { id: string; name: string }[] }

  const domainOptions = domainsData.domains.map((d) => ({ value: d.id, label: d.name }))

  const fields: FieldSpec[] = [
    { key: "domainId", label: "Domaine", type: "select", required: true, options: domainOptions },
    { key: "name", label: "Nom", type: "text", required: true },
    { key: "slug", label: "Slug", type: "text", required: true },
    { key: "description", label: "Description", type: "textarea", required: true },
    { key: "targetJob", label: "Métier cible", type: "text" },
    { key: "estimatedMonths", label: "Durée estimée (mois)", type: "number", min: 1 },
    { key: "averageSalary", label: "Salaire moyen", type: "text" },
    { key: "language", label: "Langue", type: "select", options: [
      { value: "FR", label: "Français" },
      { value: "EN", label: "Anglais" },
    ]},
    { key: "mode", label: "Mode", type: "select", options: [
      { value: "CLASSIC", label: "Classique" },
      { value: "AI_GENERATED", label: "IA Générative" },
    ]},
    { key: "trackType", label: "Type", type: "select", options: [
      { value: "FULL_RECONVERSION", label: "Reconversion" },
      { value: "SPECIALIZATION", label: "Spécialisation" },
      { value: "UPSKILLING", label: "Upskilling" },
    ]},
    { key: "minGpaForStage", label: "GPA min stage", type: "number", min: 0, max: 20, step: 0.5 },
    { key: "minGpaForCert", label: "GPA min certificat", type: "number", min: 0, max: 20, step: 0.5 },
    { key: "isPublished", label: "Publié", type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: "Nom" },
    { key: "slug", label: "Slug" },
    { key: "domain", label: "Domaine", format: (v) => (v as { name?: string })?.name ?? "-" },
    { key: "estimatedMonths", label: "Mois" },
    { key: "mode", label: "Mode" },
    { key: "trackType", label: "Type" },
    { key: "isPublished", label: "Publié", format: (v) => (v ? "Oui" : "Non") },
  ]

  return (
    <AdminCatalogClient
      title="Tracks"
      endpoint="/api/admin/tracks"
      fields={fields}
      columns={columns}
      initialItems={tracksData.tracks}
    />
  )
}
