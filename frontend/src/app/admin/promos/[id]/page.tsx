import { cookies } from "next/headers"
import { redirect, notFound } from "next/navigation"
import PromoAdminClient from "./PromoAdminClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

type User = { id: string; name: string | null; firstName: string | null; lastName: string | null; email: string }
type Track = { id: string; name: string; domain: { name: string } }
type Promo = {
  id: string; name: string; status: string; maxSize: number
  startDate: string; endDate: string | null; trackId: string
  members: { id: string; joinedAt: string; user: User & { enrollments: Array<{ gpa: { currentGpa: number } | null }> } }[]
}

export default async function AdminPromoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { id } = await params

  let promo: Promo | null = null
  let tracks: Track[] = []
  let allUsers: User[] = []

  if (id !== "new") {
    const res = await fetch(`${apiUrl}/api/admin/promos/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
    if (res.status === 404) notFound()
    if (res.status === 403) redirect("/dashboard")
    if (!res.ok) redirect("/auth/login")
    const data = (await res.json()) as { promo: Promo; tracks: Track[]; allUsers: User[] }
    promo = data.promo
    tracks = data.tracks
    allUsers = data.allUsers
  } else {
    const [tracksRes, usersRes] = await Promise.all([
      fetch(`${apiUrl}/api/admin/tracks`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
      fetch(`${apiUrl}/api/admin/users`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
    ])
    if (tracksRes.status === 403) redirect("/dashboard")
    if (!tracksRes.ok) redirect("/auth/login")
    const tracksData = (await tracksRes.json()) as { tracks: Track[] }
    const usersData = (await usersRes.json()) as { users: User[] }
    tracks = tracksData.tracks
    allUsers = usersData.users
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-8">
        {id === "new" ? "Nouvelle promotion" : `Gérer — ${promo?.name}`}
      </h1>
      <PromoAdminClient
        promo={promo}
        tracks={tracks}
        allUsers={allUsers}
      />
    </div>
  )
}
