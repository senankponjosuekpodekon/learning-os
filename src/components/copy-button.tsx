"use client"

import { useState } from "react"
import { Copy, Check } from "lucide-react"

interface CopyButtonProps {
  value: string
  size?: "sm" | "md"
}

export function CopyButton({ value, size = "sm" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("[COPY_BUTTON]", err)
    }
  }

  const baseClasses =
    "inline-flex items-center gap-1 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary"
  const sizeClasses =
    size === "sm" ? "text-[11px] px-2.5 py-1.5" : "text-xs px-3 py-2"

  return (
    <button
      type="button"
      onClick={copy}
      aria-label="Copier le code"
      className={`${baseClasses} ${sizeClasses}`}
      style={{ borderColor: "var(--border)", color: "var(--foreground)", background: "rgba(15,23,42,0.4)" }}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copié" : "Copier"}
    </button>
  )
}
