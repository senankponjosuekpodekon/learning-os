import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import Link from "next/link"
import { Compass, FolderOpen, MessagesSquare, KanbanSquare, FileSearch } from "lucide-react"

export async function generateMetadata() {
  const t = await getTranslations("job_search")
  return { title: t("metadata_title") }
}

const tools = [
  { href: "/dashboard/career-studio", icon: Compass, key: "career_studio" },
  { href: "/dashboard/portfolio", icon: FolderOpen, key: "portfolio" },
  { href: "/dashboard/document-review", icon: FileSearch, key: "document_review" },
  { href: "/dashboard/interview", icon: MessagesSquare, key: "interview" },
  { href: "/dashboard/applications", icon: KanbanSquare, key: "applications" },
] as const

export default async function JobSearchPage() {
  const t = await getTranslations("job_search")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  return (
    <main className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-8" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle")}
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        {tools.map((tool) => (
          <Link
            key={tool.href}
            href={tool.href}
            className="rounded-2xl p-5 transition-all hover:scale-[1.01]"
            style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
          >
            <tool.icon className="w-6 h-6 mb-3" style={{ color: "var(--accent)" }} />
            <h2 className="font-semibold mb-1">{t(`tools.${tool.key}.title`)}</h2>
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              {t(`tools.${tool.key}.description`)}
            </p>
          </Link>
        ))}
      </div>
    </main>
  )
}
