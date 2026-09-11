import { cookies } from "next/headers"
import { redirect, notFound } from "next/navigation"
import ModuleForm from "./ModuleForm"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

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
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { id } = await params

  const levelsRes = await fetch(`${apiUrl}/api/admin/levels`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (levelsRes.status === 403) redirect("/dashboard")
  if (!levelsRes.ok) redirect("/auth/login")
  const levelsData = (await levelsRes.json()) as { levels: Level[] }

  let module: Module | null = null
  if (id !== "new") {
    const res = await fetch(`${apiUrl}/api/admin/modules/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
    if (res.status === 404) notFound()
    if (!res.ok) redirect("/auth/login")
    const data = (await res.json()) as { module: Module }
    module = data.module
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">
        {id === "new" ? "Nouveau module" : `Éditer — ${module?.code}`}
      </h1>
      <ModuleForm
        module={module}
        levels={levelsData.levels}
      />
    </div>
  )
}
