export function Stars({ count, size = "text-base", label = true }: { count: number; size?: string; label?: boolean }) {
  return (
    <span className={`inline-flex gap-0.5 leading-none ${size}`} role={label ? "img" : undefined} aria-label={label ? `${count} of 3 stars` : undefined} aria-hidden={label ? undefined : true}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= count ? "text-primary" : "text-border"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Bar({ value, className = "" }: { value: number; className?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-surface-2 ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="h-full bg-primary motion-safe:transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40 disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary = "min-h-11 min-w-11 rounded-lg border border-primary bg-primary px-3 text-sm font-medium text-primary-fg hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
