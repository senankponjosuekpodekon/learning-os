import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { apiFetchServer } from "@/lib/api"

export default async function PedagogueLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/auth/me", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { user?: { role?: string } }
  const role = data.user?.role
  if (role !== "PEDAGOGUE" && role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  return <>{children}</>
}
