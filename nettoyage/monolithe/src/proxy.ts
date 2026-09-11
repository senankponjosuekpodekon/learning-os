import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

const PUBLIC_FILE = /\.(?:png|jpg|jpeg|gif|svg|ico|webp|css|js|json|woff|woff2|ttf|eot|otf|mp4|webm|pdf)$/

const PROTECTED_ROUTES = [
  { pattern: /^\/admin(?:\/|$)/, roles: ["ADMIN", "SUPER_ADMIN"] },
  { pattern: /^\/reviewer(?:\/|$)/, roles: ["REVIEWER", "ADMIN", "SUPER_ADMIN"] },
  { pattern: /^\/pedagogue(?:\/|$)/, roles: ["PEDAGOGUE", "ADMIN", "SUPER_ADMIN"] },
  { pattern: /^\/dashboard(?:\/|$)/, roles: ["LEARNER", "REVIEWER", "PEDAGOGUE", "ADMIN", "SUPER_ADMIN"] },
  { pattern: /^\/onboarding(?:\/|$)/, roles: ["LEARNER", "REVIEWER", "PEDAGOGUE", "ADMIN", "SUPER_ADMIN"] },
]

const AUTH_ROUTES = ["/auth/login", "/auth/register", "/auth/error"]

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip static files and public assets
  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/public/") ||
    PUBLIC_FILE.test(pathname)
  ) {
    return NextResponse.next()
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: "authjs.session-token",
  })

  const isAuthenticated = !!token
  const userRole = (token?.role as string) || "LEARNER"

  // Redirect authenticated users away from auth pages
  if (isAuthenticated && AUTH_ROUTES.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  // Check protected routes
  const matchedRoute = PROTECTED_ROUTES.find((route) => route.pattern.test(pathname))
  if (matchedRoute) {
    if (!isAuthenticated) {
      const loginUrl = new URL("/auth/login", request.url)
      loginUrl.searchParams.set("callbackUrl", pathname)
      return NextResponse.redirect(loginUrl)
    }

    if (!matchedRoute.roles.includes(userRole)) {
      return NextResponse.redirect(new URL("/auth/error?error=AccessDenied", request.url))
    }
  }

  // Add security headers to every response
  const response = NextResponse.next()
  const cspHeader = buildCspHeader()
  response.headers.set("Content-Security-Policy", cspHeader)
  response.headers.set("X-Frame-Options", "DENY")
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

  return response
}

function buildCspHeader(): string {
  const directives = [
    "default-src 'self'",
    "connect-src 'self' *.google-analytics.com",
    "img-src 'self' data: blob: https:",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' *.google.com https://js.stripe.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ]

  return directives.join("; ")
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api|favicon.ico|sitemap.xml|robots.txt).*)",
  ],
}
