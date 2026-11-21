"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"

const HomeNav = dynamic(() => import("./HomeNav"), {
  loading: () => null,
})

const hiddenPrefixes = [
  "/dashboard",
  "/admin",
  "/auth",
  "/onboarding",
  "/pedagogue",
  "/recruiter",
  "/reviewer",
  "/profil",
  "/verify",
]

export default function ConditionalNav() {
  const pathname = usePathname() || ""

  if (hiddenPrefixes.some((prefix) => pathname.startsWith(prefix))) {
    return null
  }

  return <HomeNav />
}
