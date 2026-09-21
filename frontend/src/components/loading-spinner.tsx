import { Loader2 } from "lucide-react"

interface LoadingSpinnerProps {
  label?: string
}

export function LoadingSpinner({ label = "Chargement..." }: LoadingSpinnerProps) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm" style={{ color: "var(--foreground-muted)" }}>
      <Loader2 className="w-4 h-4 animate-spin" />
      <span>{label}</span>
    </div>
  )
}
