import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import Link from "next/link"
import { LayoutDashboard, LogOut } from "lucide-react"

export default async function RecruiterLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session || session.user.role !== "RECRUITER" || !session.user.companyId) {
    redirect("/auth/login")
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="w-full md:w-60 border-r p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <div className="font-bold text-lg mb-6">Recruteur</div>
        <nav className="space-y-2">
          <Link
            href="/recruiter"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
            style={{ background: "var(--surface-2)", color: "var(--foreground)" }}
          >
            <LayoutDashboard className="w-4 h-4" /> Tableau de bord
          </Link>
        </nav>
        <div className="mt-auto pt-6">
          <Link
            href="/api/auth/signout"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm"
            style={{ color: "var(--foreground-muted)" }}
          >
            <LogOut className="w-4 h-4" /> Déconnexion
          </Link>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">{children}</main>
    </div>
  )
}
