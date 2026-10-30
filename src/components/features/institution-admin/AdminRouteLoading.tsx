export function AdminRouteLoading({ label = 'Loading administration data' }: { label?: string }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="space-y-2">
        <div className="bg-muted h-7 w-56 animate-pulse rounded-md" />
        <div className="bg-muted/70 h-4 w-80 max-w-full animate-pulse rounded-md" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="border-border bg-card flex items-center gap-3 rounded-xl border p-4">
            <div className="bg-muted h-10 w-10 shrink-0 animate-pulse rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="bg-muted h-5 w-14 animate-pulse rounded" />
              <div className="bg-muted/70 h-3 w-24 animate-pulse rounded" />
            </div>
          </div>
        ))}
      </div>
      <div className="border-border bg-card rounded-xl border">
        <div className="border-border border-b p-4">
          <div className="bg-muted h-4 w-40 animate-pulse rounded" />
        </div>
        <div className="divide-border divide-y">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3 p-4">
              <div className="bg-muted h-8 w-8 animate-pulse rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="bg-muted h-3.5 w-1/3 animate-pulse rounded" />
                <div className="bg-muted/70 h-3 w-1/2 animate-pulse rounded" />
              </div>
              <div className="bg-muted h-6 w-16 animate-pulse rounded-full" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
