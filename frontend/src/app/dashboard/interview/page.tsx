import { getTranslations } from "next-intl/server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import InterviewClient from "./InterviewClient"

export async function generateMetadata() {
  const t = await getTranslations("interview")
  return { title: t("metadata_title") }
}

export default async function InterviewPage() {
  const t = await getTranslations("interview")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  return (
    <main className="p-4 md:p-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-2">{t("title")}</h1>
      <p className="text-sm mb-6" style={{ color: "var(--foreground-muted)" }}>
        {t("subtitle")}
      </p>
      <InterviewClient />
    </main>
  )
}
