export default function RootLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <div className="flex w-full max-w-3xl flex-col gap-6 rounded-3xl border border-border bg-surface p-8 shadow-2xl">
        <div className="flex flex-col gap-3">
          <div className="h-6 w-48 animate-pulse rounded-full bg-surface-2" />
          <div className="h-4 w-72 animate-pulse rounded-full bg-surface-2" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-2xl border border-border bg-background/60 p-4">
              <div className="h-4 w-24 animate-pulse rounded-full bg-surface-2" />
              <div className="mt-3 h-8 w-32 animate-pulse rounded-full bg-surface-2" />
              <div className="mt-4 h-3 w-full animate-pulse rounded-full bg-surface-2" />
            </div>
          ))}
        </div>
        <div className="flex gap-3">
          <div className="h-12 w-32 animate-pulse rounded-xl bg-surface-2" />
          <div className="h-12 w-44 animate-pulse rounded-xl bg-surface-2" />
        </div>
      </div>
    </main>
  )
}
