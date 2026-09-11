import { API_URL as apiUrl } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import SupportClient, { type Ticket } from "./SupportClient"

export const metadata = {
  title: "Support — Learning OS",
}

export default async function SupportPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/support`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    tickets: Ticket[]
    modules: { id: string; title: string; code: string }[]
  }

  return <SupportClient tickets={data.tickets} modules={data.modules} />
}
