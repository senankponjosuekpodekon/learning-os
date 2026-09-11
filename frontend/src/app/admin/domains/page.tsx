import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default async function AdminDomainsPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/admin/domains`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { domains: Record<string, unknown>[] }

  const fields: FieldSpec[] = [
    { key: "name", label: "Nom", type: "text", required: true },
    { key: "slug", label: "Slug", type: "text", required: true },
    { key: "description", label: "Description", type: "textarea", required: true },
    { key: "sector", label: "Secteur", type: "select", options: [
      { value: "DIGITAL", label: "Digital" },
      { value: "INDUSTRY", label: "Industrie" },
      { value: "AERONAUTICS", label: "Aéronautique" },
      { value: "ENERGY", label: "Énergie" },
      { value: "HEALTH", label: "Santé" },
      { value: "CONSTRUCTION", label: "Construction" },
      { value: "LOGISTICS", label: "Logistique" },
      { value: "FINANCE", label: "Finance" },
      { value: "OTHER", label: "Autre" },
    ]},
    { key: "trend", label: "Tendance", type: "select", options: [
      { value: "GROWING", label: "En croissance" },
      { value: "STABLE", label: "Stable" },
      { value: "DECLINING", label: "En déclin" },
    ]},
    { key: "iconUrl", label: "URL icône", type: "text" },
    { key: "isActive", label: "Actif", type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: "Nom" },
    { key: "slug", label: "Slug" },
    { key: "sector", label: "Secteur" },
    { key: "trend", label: "Tendance" },
    { key: "isActive", label: "Actif", format: (v) => (v ? "Oui" : "Non") },
    { key: "_count", label: "Tracks", format: (v) => String((v as { tracks: number })?.tracks ?? 0) },
  ]

  return (
    <AdminCatalogClient
      title="Domaines"
      endpoint="/api/admin/domains"
      fields={fields}
      columns={columns}
      initialItems={data.domains}
    />
  )
}
