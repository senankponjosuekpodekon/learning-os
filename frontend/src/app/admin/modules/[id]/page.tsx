import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import ModuleForm from "./ModuleForm"

type Level = { id: string; name: string; order: number; track: { name: string; domain: { name: string } } }
type Module = {
  id: string; code: string; title: string; description: string
  level: string; order: number; durationDays: number; gpaWeight: number
  pdfUrl: string | null; isPublished: boolean; levelId: string
  exercises: { id: string; title: string; description: string; order: number; difficulty: number; isDefi?: boolean }[]
  skills: { id: string; name: string }[]
}

export default async function AdminModuleEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const t = await getTranslations("admin_module")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { id } = await params

  const levelsRes = await apiFetchServer("/api/admin/levels", token)
  if (levelsRes.status === 403) redirect("/dashboard")
  if (!levelsRes.ok) redirect("/auth/login")
  const levelsData = (await levelsRes.json()) as { levels: Level[] }

  let module: Module | null = null
  if (id !== "new") {
    const res = await apiFetchServer(`/api/admin/modules/${id}`, token)
    if (res.status === 404) notFound()
    if (!res.ok) redirect("/auth/login")
    const data = (await res.json()) as { module: Module }
    module = data.module
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">
        {id === "new" ? t("new_title") : t("edit_title", { code: module?.code ?? "" })}
      </h1>
      <ModuleForm
        module={module}
        levels={levelsData.levels}
      />
    </div>
  )
}
