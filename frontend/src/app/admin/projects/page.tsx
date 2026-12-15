import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import Link from "next/link"
import { Plus, Clock, FileEdit, Eye } from "lucide-react"

type Project = {
  id: string
  code: string
  title: string
  status: "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED"
  estimatedMinutes: number
  moduleId: string | null
  steps: Array<{ id: string; order: number; title: string; isExercise: boolean; checkCommand: string | null }>
}

const STATUS_STYLE: Record<string, { color: string; bg: string }> = {
  DRAFT: { color: "var(--foreground-muted)", bg: "var(--surface-2)" },
  IN_REVIEW: { color: "#b45309", bg: "rgba(245,158,11,0.12)" },
  PUBLISHED: { color: "#15803d", bg: "rgba(34,197,94,0.12)" },
  ARCHIVED: { color: "var(--foreground-muted)", bg: "var(--surface-2)" },
}

export default async function AdminProjectsPage() {
  const t = await getTranslations("admin_projects")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/admin/projects", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { projects: Project[] }
  const projects = data.projects

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1">{t("title")}</h1>
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            {t("subtitle", { count: projects.length })}
          </p>
        </div>
        <Link
          href="/admin/projects/new"
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium"
          style={{ background: "var(--primary)", color: "white" }}
        >
          <Plus className="w-4 h-4" /> {t("new_project")}
        </Link>
      </div>

      {projects.length === 0 ? (
        <div
          className="rounded-xl border p-10 text-center"
          style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        >
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>{t("empty")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => {
            const checksCount = project.steps.filter((s) => s.checkCommand).length
            const style = STATUS_STYLE[project.status] ?? STATUS_STYLE.DRAFT
            return (
              <div
                key={project.id}
                className="rounded-xl border p-4 flex items-center gap-4"
                style={{ borderColor: "var(--border)", background: "var(--surface)" }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium truncate">{project.title}</span>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{ color: style.color, background: style.bg }}
                    >
                      {t(`status_${project.status}`)}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs" style={{ color: "var(--foreground-muted)" }}>
                    <span className="font-mono">{project.code}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {project.estimatedMinutes} min
                    </span>
                    <span>
                      {t("steps_count", { count: project.steps.length })} — {t("checks_count", { count: checksCount })}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {project.status === "PUBLISHED" && (
                    <Link
                      href={`/dashboard/projects/${project.code}`}
                      className="p-2 rounded-lg border"
                      style={{ borderColor: "var(--border)", color: "var(--foreground-muted)" }}
                      title={t("preview")}
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                  )}
                  <Link
                    href={`/admin/projects/${project.id}`}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm"
                    style={{ borderColor: "var(--border)" }}
                  >
                    {project.status === "PUBLISHED" ? <Eye className="w-3.5 h-3.5" /> : <FileEdit className="w-3.5 h-3.5" />}
                    {t("edit")}
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
