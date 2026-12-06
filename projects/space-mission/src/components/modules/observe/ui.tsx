import type { ReactNode } from "react";

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-border bg-surface p-3 ${className}`}>
      {title ? <h3 className="mb-2 font-display text-sm font-semibold tracking-wide text-primary">{title}</h3> : null}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2 px-2.5 py-1.5">
      <div className="text-[11px] uppercase tracking-wide text-muted">{label}</div>
      <div className="truncate text-sm font-medium tabular-nums">{value}</div>
      {hint ? <div className="text-[11px] text-muted">{hint}</div> : null}
    </div>
  );
}

export function Slider({
  label, value, min, max, step = 0.01, onChange, format, id,
}: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string; id?: string;
}) {
  const sid = id ?? `sl-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={sid} className="flex justify-between gap-2 text-xs text-muted">
        <span>{label}</span>
        <span className="tabular-nums text-fg">{format ? format(value) : value}</span>
      </label>
      <input
        id={sid}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-11 w-full accent-[var(--color-primary)]"
      />
    </div>
  );
}

export function Chip({ active, onClick, children, color }: { active?: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      style={active && color ? { borderColor: color, color } : undefined}
      className={`min-h-11 min-w-11 shrink-0 rounded-lg border px-2.5 text-sm ${
        active ? "border-primary bg-surface-2 text-primary" : "border-border bg-surface-2 text-fg hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

export function Btn({ children, onClick, disabled, kind = "default" }: { children: ReactNode; onClick: () => void; disabled?: boolean; kind?: "default" | "primary" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-11 min-w-11 rounded-lg border px-3 text-sm disabled:opacity-40 ${
        kind === "primary" ? "border-primary bg-primary text-primary-fg font-medium" : "border-border bg-surface-2 hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

export function NumField({
  label, value, onChange, step = "any", unit,
}: {
  label: string; value: number; onChange: (v: number) => void; step?: string; unit?: string;
}) {
  const id = `nf-${label.replace(/\W+/g, "-")}`;
  return (
    <div className="flex flex-col gap-0.5">
      <label htmlFor={id} className="text-xs text-muted">
        {label}
        {unit ? <span> ({unit})</span> : null}
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        value={Number.isFinite(value) ? value : ""}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
        className="min-h-11 w-full rounded-lg border border-border bg-bg px-2 text-sm tabular-nums"
      />
    </div>
  );
}

export function Note({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "warn" }) {
  return <p className={`text-xs leading-relaxed ${tone === "warn" ? "text-primary" : "text-muted"}`}>{children}</p>;
}

export const canvasCls = "block w-full rounded-lg border border-border bg-[#0b0f13] touch-pan-y";
