"use client"

import { usePathname } from "next/navigation"
import HomeNav from "./HomeNav"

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
