"use client"

import { useEffect } from "react"
import { API_URL } from "@/lib/api"

const PING_INTERVAL_MS = 5 * 60 * 1000 // 5 min

export default function KeepAlive() {
  useEffect(() => {
    const ping = async () => {
      try {
        await fetch(`${API_URL}/api/health`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          keepalive: true,
        })
      } catch {
        // ignore : keep-alive n'est pas critique
      }
    }

    // Ping immédiat au montage, puis toutes les 5 minutes
    ping()
    const id = setInterval(ping, PING_INTERVAL_MS)
    return () => clearInterval(id)
  }, [])

  return null
}
