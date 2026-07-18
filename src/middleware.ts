import { NextResponse, type NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN", "PEDAGOGUE"])

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const requiresAdmin = pathname.startsWith("/admin")
  const requiresDashboardAccess = pathname.startsWith("/dashboard")

  if (!requiresAdmin && !requiresDashboardAccess) {
    return NextResponse.next()
  }

  const session = await getToken({ req: request })

  if (!session) {
    const loginUrl = new URL("/auth/login", request.nextUrl.origin)
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (requiresAdmin) {
    const role = session.role as string | undefined
    if (!role || !ADMIN_ROLES.has(role)) {
      const errorUrl = new URL("/auth/error", request.nextUrl.origin)
      errorUrl.searchParams.set("error", "AccessDenied")
      return NextResponse.redirect(errorUrl)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
}
