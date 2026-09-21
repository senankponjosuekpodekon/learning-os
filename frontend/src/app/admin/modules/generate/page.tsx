import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import GenerateModuleClient from "./GenerateModuleClient"

type Level = { id: string; name: string; order: number; track: { name: string; domain: { name: string } } }

export default async function GenerateModulePage() {
  const t = await getTranslations("admin_module")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/levels", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { levels: Level[] }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full w-fit mb-4"
          style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
          🤖 Ollama — IA locale
        </div>
        <h1 className="text-2xl font-bold mb-2">{t("generate_title")}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {t("generate_subtitle")}
        </p>
      </div>
      <GenerateModuleClient levels={data.levels} />
    </div>
  )
}
