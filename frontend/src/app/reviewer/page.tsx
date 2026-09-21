import { getTranslations } from "next-intl/server"
import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import ReviewerClient, { type ModuleRef, type Person, type Review } from "./ReviewerClient"

export async function generateMetadata() {
  const t = await getTranslations("reviewer")
  return { title: `${t("title")} — Learning OS` }
}

export default async function ReviewerPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await apiFetchServer("/api/reviewer", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as {
    reviews: Review[]
    learners: Person[]
    modules: ModuleRef[]
    reviewerId: string
    isAdmin: boolean
  }

  return (
    <ReviewerClient
      reviews={data.reviews}
      learners={data.learners}
      modules={data.modules}
      reviewerId={data.reviewerId}
      isAdmin={data.isAdmin}
    />
  )
}
