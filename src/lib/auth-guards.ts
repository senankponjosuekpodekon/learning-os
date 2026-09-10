import { NextResponse } from "next/server"
import type { Session } from "next-auth"

export function requireAdmin(session: Session | null): NextResponse<{ error: string }> | null {
  if (!session || !["ADMIN", "SUPER_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 403 })
  }
  return null
}

export function requireAuth(session: Session | null): NextResponse<{ error: string }> | null {
  if (!session) {
    return NextResponse.json({ error: "Non authentifié." }, { status: 401 })
  }
  return null
}
