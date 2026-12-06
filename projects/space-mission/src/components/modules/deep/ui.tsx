import type { ReactNode } from "react";

/** Full-screen scene frame: header with title and an Exit button (>=44px touch target), body fills the rest. */
export function SceneShell({ title, subtitle, onExit, children }: { title: string; subtitle?: string; onExit: () => void; children: ReactNode }) {
  return (
    <div className="flex h-full w-full flex-col bg-[#05070a] text-sm text-[#e7e2d6]" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-1.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold leading-tight">{title}</h2>
          {subtitle ? <p className="truncate text-xs text-muted">{subtitle}</p> : null}
        </div>
        <button type="button" onClick={onExit} className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm font-medium hover:border-primary/50" aria-label="Exit">
          Exit
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">{children}</div>
    </div>
  );
}

export function Chip({ active, onClick, children, title, disabled }: { active?: boolean; onClick: () => void; children: ReactNode; title?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      aria-pressed={active}
      disabled={disabled}
      className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3 text-xs disabled:opacity-50 ${active ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface-2 text-[#cfd3cc] hover:border-primary/40"}`}
    >
      {children}
    </button>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-border bg-surface/80 px-2 py-1.5 [scrollbar-width:none]">{children}</div>;
}

export function Bar({ label, value, weight, hint }: { label: string; value: number; weight?: string; hint?: string }) {
  return (
    <div title={hint}>
      <div className="flex justify-between text-xs text-muted">
        <span>
          {label}
          {weight ? ` · weight ${weight}` : ""}
        </span>
        <span>{Math.round(value * 100)}%</span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-surface-2">
        <div className="h-full rounded bg-primary" style={{ width: `${Math.max(2, value * 100)}%` }} />
      </div>
    </div>
  );
}

export function Stat({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-border/50 py-0.5 text-xs">
      <span className="text-muted">{k}</span>
      <span className="text-right tabular-nums">{v}</span>
    </div>
  );
}

export function Slider({ label, value, min, max, step, onChange, format, disabled }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string; disabled?: boolean }) {
  return (
    <label className="block text-xs text-muted">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="tabular-nums text-[#e7e2d6]">{format ? format(value) : value}</span>
      </span>
      <input type="range" className="mt-1 h-11 min-h-11 w-full disabled:opacity-50" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Btn({ onClick, children, primary, disabled }: { onClick: () => void; children: ReactNode; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 rounded-lg border px-3 text-sm font-medium disabled:opacity-40 ${primary ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 hover:border-primary/50"}`}
    >
      {children}
    </button>
  );
}

export function Note({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warn" }) {
  return <p className={`rounded-md border px-2 py-1 text-xs leading-snug ${tone === "warn" ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted"}`}>{children}</p>;
}
