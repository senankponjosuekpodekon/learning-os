import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

/**
 * Garde de routes : /dashboard, /admin, /recruiter… exigent un cookie de session.
 * Ce n'est PAS la source de vérité (l'API vérifie le JWT et le rôle à chaque appel) :
 * c'est un filtre de confort qui évite de rendre ces pages pour un visiteur anonyme.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get("auth-token")?.value) {
    const url = new URL("/auth/login", request.url)
    url.searchParams.set("callbackUrl", request.nextUrl.pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/onboarding/:path*", "/recruiter/:path*", "/pedagogue/:path*", "/reviewer/:path*"],
}
