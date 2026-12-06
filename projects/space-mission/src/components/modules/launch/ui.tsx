import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { loadMissionStars, mergeMissionStars, MISSION_STARS_KEY, parseMissionStars, saveMissionStars, type MissionStars } from "@/modules/launch/stars";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

export function Btn({ children, onClick, active, disabled, small, tone, title, className }: { children: ReactNode; onClick?: () => void; active?: boolean; disabled?: boolean; small?: boolean; tone?: "primary" | "danger" | "ok"; title?: string; className?: string }) {
  const t = tone === "primary" ? "border-primary bg-primary text-primary-fg font-semibold" : tone === "danger" ? "border-red-500/70 bg-red-600/80 text-white font-semibold" : tone === "ok" ? "border-emerald-500/60 bg-emerald-600/70 text-white" : active ? "border-primary/70 bg-primary/15 text-primary" : "border-border bg-surface-2 hover:border-primary/40";
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} aria-pressed={active}
      className={cx("min-h-11 min-w-11 rounded-lg border px-2.5 text-sm transition-colors disabled:opacity-40", small && "text-xs", t, className)}>
      {children}
    </button>
  );
}
export function Card({ title, children, className, right }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={cx("rounded-xl border border-border bg-surface p-3", className)}>
      {title ? <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3>{right}</div> : null}
      {children}
    </section>
  );
}
export function Stat({ label, value, unit, warn }: { label: string; value: string; unit?: string; warn?: boolean }) {
  return (
    <div className={cx("rounded-lg border bg-surface-2 px-2 py-1", warn ? "border-red-500/60" : "border-border")}>
      <div className="text-[10px] uppercase tracking-wide text-muted">{label}</div>
      <div className="font-mono text-sm tabular-nums">{value}{unit ? <span className="ml-0.5 text-[10px] text-muted">{unit}</span> : null}</div>
    </div>
  );
}
export function Slider({ label, value, min, max, step, onChange, fmt, disabled }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string; disabled?: boolean }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between text-muted"><span>{label}</span><span className="font-mono text-primary">{fmt ? fmt(value) : value}</span></span>
      <input type="range" className="h-11 min-h-11 w-full" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(parseFloat(e.target.value))} />
    </label>
  );
}
export function Select<T extends string>({ label, value, options, onChange, disabled }: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <label className="block text-xs">
      <span className="text-muted">{label}</span>
      <select aria-label={label} disabled={disabled} className="mt-0.5 min-h-11 w-full rounded-lg border border-border bg-surface-2 px-2 text-sm" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
    </label>
  );
}
export function Tag({ children, tone }: { children: ReactNode; tone?: "warn" | "ok" }) {
  return <span className={cx("inline-block rounded-full border px-2 py-0.5 text-[10px]", tone === "warn" ? "border-amber-500/60 text-amber-300" : tone === "ok" ? "border-emerald-500/60 text-emerald-300" : "border-border text-muted")}>{children}</span>;
}
export const Approx = ({ children }: { children?: ReactNode }) => <p className="text-[11px] italic text-muted">{children ?? "Approximate figures and a simplified educational model: not for flight planning."}</p>;

/** Re-render at a fixed rate (default 8 Hz) while mounted. */
export function useTick(hz = 8) {
  const [, set] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => { if (!document.hidden) set((n) => (n + 1) & 0xffff); }, 1000 / hz);
    return () => window.clearInterval(id);
  }, [hz]);
}
export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const h = () => setR(m.matches);
    m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, []);
  return r;
}
export function useMissionStars(): [MissionStars, (v: MissionStars) => void] {
  const [v, setV] = useState<MissionStars>(() => loadMissionStars());
  useEffect(() => {
    const local = (event: Event) => setV((previous) => mergeMissionStars(previous, parseMissionStars((event as CustomEvent).detail)));
    const external = (event: StorageEvent) => { if (event.key === MISSION_STARS_KEY) setV(loadMissionStars()); };
    window.addEventListener("apsis:launch-stars", local);
    window.addEventListener("storage", external);
    return () => { window.removeEventListener("apsis:launch-stars", local); window.removeEventListener("storage", external); };
  }, []);
  const set = useCallback((x: MissionStars) => {
    const next = mergeMissionStars(loadMissionStars(), x);
    setV((previous) => mergeMissionStars(previous, next));
    saveMissionStars(next);
    window.dispatchEvent(new CustomEvent("apsis:launch-stars", { detail: next }));
  }, []);
  return [v, set];
}
export function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[] = []) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w: r.width, h: r.height, dpr };
      c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  const paint = () => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const { w, h, dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw(ctx, w, h);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(paint, deps);
  return { ref, paint };
}
