import { apiRoute } from "@/lib/api/api-route"
import { NextResponse } from "next/server"
import { safeAuth } from "@/lib/auth"
import { db } from "@/lib/db"

const ALLOWED_ROLES = ["LEARNER", "REVIEWER", "ADMIN", "SUPER_ADMIN", "RECRUITER"] as const
type Role = typeof ALLOWED_ROLES[number]

async function _PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await safeAuth()
  if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })
  if (!["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
  }

  const { id } = await params
  const { role, companyId } = await req.json()

  if (!ALLOWED_ROLES.includes(role as Role)) {
    return NextResponse.json({ error: "Rôle invalide." }, { status: 400 })
  }

  // Empêcher de se rétrograder soi-même
  if (id === session.user.id && role !== session.user.role) {
    return NextResponse.json({ error: "Tu ne peux pas modifier ton propre rôle." }, { status: 403 })
  }

  if (role === "RECRUITER" && !companyId) {
    return NextResponse.json({ error: "Un recruteur doit être lié à une entreprise." }, { status: 400 })
  }

  if (role !== "RECRUITER" && companyId) {
    return NextResponse.json({ error: "Seul le rôle recruteur accepte un companyId." }, { status: 400 })
  }

  if (companyId) {
    const company = await db.company.findUnique({ where: { id: companyId } })
    if (!company) return NextResponse.json({ error: "Entreprise introuvable." }, { status: 404 })
  }

  const updated = await db.user.update({
    where: { id },
    data: {
      role: role as Role,
      companyId: role === "RECRUITER" ? companyId : null,
    },
    select: { id: true, email: true, role: true, companyId: true },
  })

  return NextResponse.json({ success: true, user: updated })
}

export async function PATCH_activate(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await safeAuth()
  if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })

  const { id } = await params
  const { isActive } = await req.json()

  const updated = await db.user.update({
    where: { id },
    data: { isActive: Boolean(isActive) },
    select: { id: true, email: true, isActive: true },
  })

  return NextResponse.json({ success: true, user: updated })
}

export const PATCH = apiRoute(_PATCH)
