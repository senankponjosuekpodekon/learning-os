"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"

export function CopyButton({ value, size = "sm" }: { value: string; size?: "sm" | "md" }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard indisponible
    }
  }

  const padding = size === "md" ? "px-3 py-2" : "px-2.5 py-1.5"

  return (
    <button
      onClick={copy}
      className={`inline-flex items-center gap-1 text-xs rounded-lg border transition-colors hover:opacity-80 ${padding}`}
      style={{ borderColor: "var(--border)", color: "var(--primary)" }}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copié" : "Copier"}
    </button>
  )
}
