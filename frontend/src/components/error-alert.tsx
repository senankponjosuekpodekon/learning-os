interface ErrorAlertProps {
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorAlert({ message, onRetry, className }: ErrorAlertProps) {
  return (
    <div
      className={`rounded-xl px-4 py-3 text-sm ${className ?? ""}`}
      style={{
        background: "rgba(239,68,68,0.1)",
        color: "var(--error)",
        border: "1px solid rgba(239,68,68,0.2)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <span>{message}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-medium underline hover:opacity-80"
          >
            Réessayer
          </button>
        )}
      </div>
    </div>
  )
}
