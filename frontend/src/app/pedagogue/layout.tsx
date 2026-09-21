import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { apiFetchServer } from "@/lib/api"
import StaffShell from "@/components/StaffShell"

export default async function PedagogueLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/auth/me", token)
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    user?: { role?: string; name?: string | null; email?: string | null }
  }
  const user = data.user
  const role = user?.role
  if (role !== "PEDAGOGUE" && role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN"
  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  return (
    <StaffShell
      title="Pédagogue"
      iconName="lifebuoy"
      namespace="pedagogue"
      items={[
        { href: "/pedagogue", iconName: "lifebuoy", labelKey: "nav_overview", exact: true },
        { href: "/pedagogue/internships", iconName: "graduation", labelKey: "nav_internships", exact: false },
      ]}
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
