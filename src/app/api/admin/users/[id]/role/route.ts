import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"

const ALLOWED_ROLES = ["LEARNER", "REVIEWER", "ADMIN", "SUPER_ADMIN"] as const
type Role = typeof ALLOWED_ROLES[number]

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 })
  if (!["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
  }

  const { id } = await params
  const { role } = await req.json()

  if (!ALLOWED_ROLES.includes(role as Role)) {
    return NextResponse.json({ error: "Rôle invalide." }, { status: 400 })
  }

  // Empêcher de se rétrograder soi-même
  if (id === session.user.id && role !== session.user.role) {
    return NextResponse.json({ error: "Tu ne peux pas modifier ton propre rôle." }, { status: 403 })
  }

  const updated = await db.user.update({
    where: { id },
    data: { role: role as Role },
    select: { id: true, email: true, role: true },
  })

  return NextResponse.json({ success: true, user: updated })
}

export async function PATCH_activate(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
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
