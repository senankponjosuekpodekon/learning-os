import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import AdminCatalogClient, { FieldSpec, ColumnSpec } from "../AdminCatalogClient"

export default async function AdminDomainsPage() {
  const session = await auth()
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    redirect("/dashboard")
  }

  const domains = await db.domain.findMany({
    include: { _count: { select: { tracks: true } } },
    orderBy: { name: "asc" },
  })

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
      initialItems={domains as unknown as Record<string, unknown>[]}
    />
  )
}
