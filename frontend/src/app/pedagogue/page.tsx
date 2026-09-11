import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import PedagogueClient, { type StrugglingLearner, type Ticket } from "./PedagogueClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export const metadata = {
  title: "Espace Pédagogue — Learning OS",
}

export default async function PedagoguePage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/pedagogue`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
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
