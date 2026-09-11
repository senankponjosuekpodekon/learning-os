import { API_URL as apiUrl } from "@/lib/api"
import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import ModuleClient from "./ModuleClient"

export default async function ModulePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/dashboard/module/${code}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
  if (res.status === 404) notFound()
  if (!res.ok) redirect("/auth/login")

  const data = await res.json()

  return (
    <ModuleClient
      module={data.module}
      progress={data.progress}
      submissions={data.submissions}
      userId={data.userId}
    />
  )
}
