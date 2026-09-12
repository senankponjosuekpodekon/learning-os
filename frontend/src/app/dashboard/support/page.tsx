import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import SupportClient, { type Ticket } from "./SupportClient"

export async function generateMetadata() {
  const t = await getTranslations("support")
  return { title: `${t("title")} — Learning OS` }
}

export default async function SupportPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/support", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    tickets: Ticket[]
    modules: { id: string; title: string; code: string }[]
  }

  return <SupportClient tickets={data.tickets} modules={data.modules} />
}
