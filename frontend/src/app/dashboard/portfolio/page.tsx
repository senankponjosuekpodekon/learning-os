import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import PortfolioClient from "./PortfolioClient"

export async function generateMetadata() {
  const t = await getTranslations("portfolio")
  return { title: t("metadata_title") }
}

export type Artifact = {
  id: string
  type: string
  title: string
  content: string
  version: number
  parentId: string | null
  createdAt: string
  updatedAt: string
  versions?: Artifact[]
}

export default async function PortfolioPage() {
  const t = await getTranslations("portfolio")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/portfolio", token)
  const data = res.ok ? ((await res.json()) as { portfolio: Artifact[] }) : { portfolio: [] }

  return (
    <main className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle")}
      </p>
      <PortfolioClient initialPortfolio={data.portfolio} />
    </main>
  )
}
