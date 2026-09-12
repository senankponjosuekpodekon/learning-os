import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import PedagogueClient, { type StrugglingLearner, type Ticket } from "./PedagogueClient"

export async function generateMetadata() {
  const t = await getTranslations("pedagogue")
  return { title: `${t("title")} — Learning OS` }
}

export default async function PedagoguePage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/pedagogue", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    tickets: Ticket[]
    pendingReviews: number
    strugglingLearners: StrugglingLearner[]
  }

  return (
    <PedagogueClient
      tickets={data.tickets}
      pendingReviews={data.pendingReviews}
      strugglingLearners={data.strugglingLearners}
    />
  )
}
