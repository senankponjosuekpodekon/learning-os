import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import PromoClient, { type Promo } from "./PromoClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export default async function PromoPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/dashboard/promo`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { promo: Promo | null; currentUserId?: string }

  if (!data.promo) {
    return (
      <div className="p-4 md:p-8 text-center" style={{ color: "var(--foreground-muted)" }}>
        <div className="text-4xl mb-4">👥</div>
        <h2 className="text-xl font-bold mb-2" style={{ color: "var(--foreground)" }}>
          Tu n&apos;es pas encore dans une promo
        </h2>
        <p className="text-sm">Inscris-toi à un parcours pour rejoindre une promotion.</p>
      </div>
    )
  }

  return <PromoClient promo={data.promo} currentUserId={data.currentUserId ?? ""} />
}
