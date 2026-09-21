import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { redirect } from "next/navigation"
import AdminCatalogClient, { FieldSpec, ColumnSpec } from "../AdminCatalogClient"

export default async function AdminTracksPage() {
  const session = await auth()
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    redirect("/dashboard")
  }

  const [tracks, domains] = await Promise.all([
    db.track.findMany({
      include: { domain: { select: { name: true } }, _count: { select: { levels: true, enrollments: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.domain.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
  ])

  const domainOptions = domains.map((d) => ({ value: d.id, label: d.name }))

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
      initialItems={tracks as unknown as Record<string, unknown>[]}
    />
  )
}
