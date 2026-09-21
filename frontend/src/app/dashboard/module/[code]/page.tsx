import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { notFound, redirect } from "next/navigation"
import ModuleClient from "./ModuleClient"

export default async function ModulePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer(`/api/dashboard/module/${code}`, token)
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
