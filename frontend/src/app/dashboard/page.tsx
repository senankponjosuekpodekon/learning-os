"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default function DashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<Record<string, unknown> | null>(null)
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    fetch(`${apiUrl}/api/auth/me`, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) {
          router.push("/auth/login")
          return
        }
        const data = await r.json()
        setUser(data.user)
      })
      .catch(() => setError("Impossible de charger la session"))

    fetch(`${apiUrl}/api/auth/dashboard`, { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) return
        const data = await r.json()
        setDashboard(data)
      })
      .catch(() => setError("Impossible de charger le dashboard"))
  }, [router])

  async function logout() {
    await fetch(`${apiUrl}/api/auth/logout`, { method: "POST", credentials: "include" })
    router.push("/auth/login")
  }

  return (
    <main style={{ maxWidth: 800, margin: "80px auto" }}>
      <h1>Dashboard</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {user ? <p>Bienvenue {String(user.name || user.email)}</p> : <p>Chargement...</p>}
      {dashboard && <pre>{JSON.stringify(dashboard, null, 2)}</pre>}
      <button onClick={logout} style={{ marginTop: 24 }}>
        Déconnexion
      </button>
    </main>
  )
}
