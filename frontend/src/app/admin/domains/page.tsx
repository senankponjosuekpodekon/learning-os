import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import AdminCatalogClient, { type FieldSpec, type ColumnSpec } from "../AdminCatalogClient"

export default async function AdminDomainsPage() {
  const t = await getTranslations("admin_domains")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/domains", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { domains: Record<string, unknown>[] }

  const fields: FieldSpec[] = [
    { key: "name", label: t("name"), type: "text", required: true },
    { key: "slug", label: t("slug"), type: "text", required: true },
    { key: "description", label: t("description"), type: "textarea", required: true },
    { key: "sector", label: t("sector"), type: "select", options: [
      { value: "DIGITAL", label: t("sector_DIGITAL") },
      { value: "INDUSTRY", label: t("sector_INDUSTRY") },
      { value: "AERONAUTICS", label: t("sector_AERONAUTICS") },
      { value: "ENERGY", label: t("sector_ENERGY") },
      { value: "HEALTH", label: t("sector_HEALTH") },
      { value: "CONSTRUCTION", label: t("sector_CONSTRUCTION") },
      { value: "LOGISTICS", label: t("sector_LOGISTICS") },
      { value: "FINANCE", label: t("sector_FINANCE") },
      { value: "OTHER", label: t("sector_OTHER") },
    ]},
    { key: "trend", label: t("trend"), type: "select", options: [
      { value: "GROWING", label: t("trend_GROWING") },
      { value: "STABLE", label: t("trend_STABLE") },
      { value: "DECLINING", label: t("trend_DECLINING") },
    ]},
    { key: "iconUrl", label: t("icon_url"), type: "text" },
    { key: "isActive", label: t("active"), type: "boolean" },
  ]

  const columns: ColumnSpec[] = [
    { key: "name", label: t("name") },
    { key: "slug", label: t("slug") },
    { key: "sector", label: t("sector") },
    { key: "trend", label: t("trend") },
    { key: "isActive", label: t("active"), format: (v) => (v ? "Oui" : "Non") },
    { key: "_count", label: t("tracks"), format: (v) => String((v as { tracks: number })?.tracks ?? 0) },
  ]

  return (
    <AdminCatalogClient
      title={t("title")}
      endpoint="/api/admin/domains"
      fields={fields}
      columns={columns}
      initialItems={data.domains}
    />
  )
}
