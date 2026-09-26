import { apiFetchServer } from "@/lib/api"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import GenerateTrackClient, { type RequestPrefill } from "./_components/GenerateTrackClient"

type Domain = { id: string; name: string }

type TrackRequestDto = {
  id: string
  topic: string
  goal: string
  currentLevel: string | null
  background: string | null
  weeklyHours: number | null
  deadline: string | null
  context: string | null
  domain: { id: string; name: string } | null
  user: { id: string; name: string | null }
}

// Convertit le brief de la demande en pré-remplissage du formulaire.
function buildPrefill(r: TrackRequestDto): RequestPrefill {
  const descParts = [
    `Objectif : ${r.goal}`,
    r.currentLevel ? `Niveau : ${r.currentLevel}` : null,
    r.background ? `Expérience : ${r.background}` : null,
    r.weeklyHours ? `Disponibilité : ${r.weeklyHours}h/semaine` : null,
    r.deadline ? `Échéance : ${r.deadline}` : null,
    r.context ? `Contexte : ${r.context}` : null,
  ].filter(Boolean)
  return {
    trackRequestId: r.id,
    forUserId: r.user.id,
    name: r.topic,
    targetJob: r.goal.slice(0, 120),
    description: descParts.join("\n"),
    domainId: r.domain?.id,
  }
}

export default async function GenerateTrackPage({ searchParams }: { searchParams: Promise<{ fromRequest?: string }> }) {
  const t = await getTranslations("admin_track")
  const token = (await cookies()).get("auth-token")?.value
  if (!token) redirect("/auth/login")

  const { fromRequest } = await searchParams

  const res = await apiFetchServer("/api/catalog/domains", token)
  if (res.status === 403) redirect("/dashboard")
  if (!res.ok) redirect("/auth/login")

  const data = (await res.json()) as { domains: Domain[] }

  // Pré-remplit depuis une TrackRequest si ?fromRequest=<id>.
  let prefill: RequestPrefill | null = null
  if (fromRequest) {
    const reqRes = await apiFetchServer("/api/admin/track-requests", token)
    if (reqRes.ok) {
      const reqData = (await reqRes.json()) as { requests: TrackRequestDto[] }
      const request = reqData.requests.find((r) => r.id === fromRequest)
      if (request) prefill = buildPrefill(request)
    }
  }

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full w-fit mb-4"
          style={{ background: "rgba(99,102,241,0.1)", color: "var(--primary)" }}>
          {t("generate_badge")}
        </div>
        <h1 className="text-2xl font-bold mb-2">{t("generate_title")}</h1>
        <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
          {prefill ? t("generate_from_request", { topic: prefill.name }) : t("generate_subtitle")}
        </p>
      </div>
      <GenerateTrackClient domains={data.domains} prefill={prefill} />
    </div>
  )
}
