import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import PromptsClient from "./PromptsClient"

export async function generateMetadata() {
  const t = await getTranslations("admin_prompts")
  return { title: t("metadata_title") }
}

export default async function AdminPromptsPage() {
  const t = await getTranslations("admin_prompts")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/prompts", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    keys: string[]
    overrides: Record<string, { prompt: string; updatedAt: string }>
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-1">{t("title")}</h1>
      <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle")}
      </p>
      <PromptsClient keys={data.keys} overrides={data.overrides} />
    </div>
  )
}
