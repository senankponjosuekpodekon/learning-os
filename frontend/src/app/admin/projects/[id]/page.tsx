import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect, notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import ProjectEditor from "../ProjectEditor"

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await getTranslations("admin_projects")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")
  const { id } = await params

  const [projectRes, modulesRes, projectsRes] = await Promise.all([
    apiFetchServer(`/api/admin/projects/${id}`, token),
    apiFetchServer("/api/admin/modules", token),
    apiFetchServer("/api/admin/projects", token),
  ])
  if (projectRes.status === 403) redirect("/dashboard")
  if (projectRes.status === 404) notFound()
  if (!projectRes.ok || !modulesRes.ok || !projectsRes.ok) redirect("/auth/login")

  const { project } = (await projectRes.json()) as { project: never }
  const modules = ((await modulesRes.json()) as { modules: Array<{ id: string; code: string; title: string }> }).modules
  const projects = ((await projectsRes.json()) as { projects: Array<{ id: string; code: string; title: string }> }).projects

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">{t("edit_project")}</h1>
      <ProjectEditor initialProject={project} modules={modules} projects={projects} />
    </div>
  )
}
