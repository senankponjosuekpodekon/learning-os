"use client"

import { useEffect, useState } from "react"
import { apiUrl } from "@/lib/api"


export default function PushSubscriber() {
  const [status, setStatus] = useState<"idle" | "granted" | "denied" | "unsupported">("idle")

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("unsupported")
      return
    }

    if (Notification.permission === "granted") {
      setStatus("granted")
    } else if (Notification.permission === "denied") {
      setStatus("denied")
    }
  }, [])

  async function subscribe() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return

    const reg = await navigator.serviceWorker.ready
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    })

    await fetch(apiUrl("/api/push/subscribe"), {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: sub.endpoint,
        keys: {
          p256dh: btoa(String.fromCharCode(...new Uint8Array(sub.getKey("p256dh")!))),
          auth: btoa(String.fromCharCode(...new Uint8Array(sub.getKey("auth")!))),
        },
      }),
    })

    setStatus("granted")
  }

  if (status === "unsupported") return null

  return (
    <button
      onClick={subscribe}
      disabled={status !== "idle"}
      className="text-sm px-4 py-2 rounded-lg font-medium disabled:opacity-50"
      style={{ background: "var(--primary)", color: "white" }}
    >
      {status === "granted" ? "Notifications activées" : status === "denied" ? "Notifications refusées" : "Activer les notifications"}
    </button>
  )
}
