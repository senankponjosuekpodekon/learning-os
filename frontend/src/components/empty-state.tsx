interface EmptyStateProps {
  title?: string
  description?: string
  icon?: React.ReactNode
  action?: React.ReactNode
}

export function EmptyState({
  title = "Rien à afficher",
  description = "Il n'y a encore aucun élément ici.",
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl border px-6 py-12 text-center"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      {icon && <div className="mb-4 opacity-40">{icon}</div>}
      <div className="text-sm font-medium mb-1">{title}</div>
      <div className="max-w-sm text-sm" style={{ color: "var(--foreground-muted)" }}>
        {description}
      </div>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
