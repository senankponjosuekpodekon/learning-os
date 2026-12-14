import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import ProjectClient from "./ProjectClient"

export default async function GuidedProjectPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")
  return <ProjectClient code={code} />
}
