import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import ReviewerClient, { type ModuleRef, type Person, type Review } from "./ReviewerClient"

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"

export const metadata = {
  title: "Espace Reviewer — Learning OS",
}

export default async function ReviewerPage() {
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const res = await fetch(`${apiUrl}/api/reviewer`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  })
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
