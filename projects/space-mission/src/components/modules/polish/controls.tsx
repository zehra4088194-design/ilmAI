import { useId, useSyncExternalStore, type ReactNode } from "react";
import { getSettings, subscribeSettings, type PolishSettings } from "@/modules/polish/settings";

export function useSettings(): PolishSettings {
  return useSyncExternalStore(subscribeSettings, getSettings, getSettings);
}

export function useStore<T>(store: { get: () => T; subscribe: (l: () => void) => () => void }): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 first:mt-0">
      <h3 className="mb-1.5 text-xs font-medium uppercase tracking-wider text-muted">{title}</h3>
      <div className="flex flex-col gap-1.5">{children}</div>
    </section>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-muted">{children}</p>;
}

export function Switch({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface-2 px-3 py-1.5">
      <div className="min-w-0 flex-1">
        <label id={id} htmlFor={`${id}-control`} className="block cursor-pointer text-sm text-fg">
          {label}
        </label>
        {hint ? <span className="block text-xs text-muted">{hint}</span> : null}
      </div>
      <button
        type="button"
        id={`${id}-control`}
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-11 w-12 min-w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-40"
      >
        <span aria-hidden className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors ${checked ? "border-primary bg-primary" : "border-border bg-surface"}`}>
          <span className={`absolute size-5 rounded-full transition-all ${checked ? "left-6 bg-primary-fg" : "left-1 bg-muted"}`} />
        </span>
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ id: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`min-h-11 min-w-11 flex-1 rounded-lg border px-2.5 text-sm font-medium transition-colors ${on ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 text-fg hover:border-primary/40"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function SliderRow({ label, value, min, max, step, format, onChange }: { label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onChange: (v: number) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3 rounded-lg border border-border bg-surface-2 px-3">
      <span className="w-20 shrink-0 text-sm text-muted">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} className="h-11 min-h-11 w-full min-w-0" onChange={(e) => onChange(Number(e.target.value))} />
      <span className="w-12 shrink-0 text-right text-sm font-medium tabular-nums text-fg">{format(value)}</span>
    </label>
  );
}

export function ActionButton({ children, onClick, primary }: { children: ReactNode; onClick: () => void; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 min-w-11 rounded-lg border px-3 text-sm font-medium transition-colors ${primary ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 text-fg hover:border-primary/40"}`}
    >
      {children}
    </button>
  );
}
