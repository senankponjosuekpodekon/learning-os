import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { ClipboardList } from "lucide-react"
import { apiFetchServer } from "@/lib/api"
import StaffShell from "@/components/StaffShell"

export default async function ReviewerLayout({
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
  if (role !== "REVIEWER" && role !== "ADMIN" && role !== "SUPER_ADMIN") {
    redirect("/dashboard")
  }

  const isAdmin = role === "ADMIN" || role === "SUPER_ADMIN"
  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?"

  return (
    <StaffShell
      title="Reviewer"
      icon={ClipboardList}
      namespace="reviewer"
      items={[{ href: "/reviewer", icon: ClipboardList, labelKey: "nav_reviews", exact: true }]}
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
