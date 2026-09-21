import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { Briefcase } from "lucide-react"
import { apiFetchServer } from "@/lib/api"
import StaffShell from "@/components/StaffShell"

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
    user?: { role?: string; companyId?: string | null; name?: string | null; email?: string | null }
  }
  const user = data.user

  if (user?.role !== "RECRUITER" && user?.role !== "ADMIN" && user?.role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  if (!user?.companyId && user?.role === "RECRUITER") {
    redirect("/dashboard")
  }

  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN"
  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  return (
    <StaffShell
      title="Recruiter"
      icon={Briefcase}
      namespace="recruiter"
      items={[{ href: "/recruiter", icon: Briefcase, labelKey: "nav_dashboard", exact: true }]}
      userName={user?.name}
      userEmail={user?.email}
      initials={initials}
      homeHref={isAdmin ? "/admin" : undefined}
      homeLabelKey={isAdmin ? "back_to_admin" : undefined}
    >
      {children}
    </StaffShell>
  )
}
