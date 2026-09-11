import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { apiFetchServer } from "@/lib/api"

export default async function RecruiterLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/auth/me", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    user?: { role?: string; companyId?: string | null }
  }
  const user = data.user

  if (user?.role !== "RECRUITER" && user?.role !== "ADMIN" && user?.role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  if (!user?.companyId && user?.role === "RECRUITER") {
    redirect("/dashboard")
  }

  return <>{children}</>
}
