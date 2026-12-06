import { useEffect, useRef, useState, type ReactNode } from "react";

export const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40 active:scale-[0.98] disabled:opacity-40";
export const btnOn = "min-h-11 min-w-11 rounded-lg border border-primary bg-primary px-2.5 text-sm font-medium text-primary-fg";

export function Chip({ on, onClick, children, title }: { on?: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button type="button" title={title} aria-pressed={on} className={on ? btnOn : btn} onClick={onClick}>
      {children}
    </button>
  );
}

export function Slider({ label, value, min, max, step = 0.01, onChange, fmt, hint }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string; hint?: string }) {
  return (
    <label className="block text-xs text-muted">
      <span className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="font-mono text-fg">{fmt ? fmt(value) : value.toFixed(2)}</span>
      </span>
      <input type="range" className="min-h-11 mt-0.5 w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
      {hint ? <span className="block text-[11px] leading-tight text-muted">{hint}</span> : null}
    </label>
  );
}

export function Row({ k, v, warn }: { k: string; v: ReactNode; warn?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/50 py-0.5 text-xs">
      <span className="text-muted">{k}</span>
      <span className={`text-right font-mono ${warn ? "text-danger" : "text-fg"}`}>{v}</span>
    </div>
  );
}

/** Bottom sheet that can be collapsed so the canvas stays usable on a phone. */
export function Sheet({ children, tabs, tab, onTab, defaultOpen = true }: { children: ReactNode; tabs?: string[]; tab?: string; onTab?: (t: string) => void; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-10 rounded-t-2xl border-t border-border bg-surface/95 backdrop-blur" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center gap-1 px-2 pt-1.5">
        <button type="button" aria-label={open ? "Collapse controls" : "Expand controls"} aria-expanded={open} onClick={() => setOpen(!open)} className="h-11 w-11 shrink-0 rounded-lg text-muted hover:text-fg">
          {open ? "▾" : "▴"}
        </button>
        <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {tabs?.map((t) => (
            <button key={t} type="button" onClick={() => { onTab?.(t); setOpen(true); }} className={`min-h-11 min-w-11 shrink-0 rounded-md px-2.5 text-xs ${t === tab ? "bg-surface-2 font-medium text-primary" : "text-muted"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>
      {open ? <div className="max-h-[38vh] overflow-y-auto overscroll-contain px-3 pb-3 pt-1.5 sm:max-h-[42vh]">{children}</div> : null}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/60 p-2 sm:items-center" onClick={onClose}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-4 outline-none">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-primary">{title}</h2>
          <button type="button" className={btn} onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function useCanvasLoop(canvasRef: React.RefObject<HTMLCanvasElement | null>, draw: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => void) {
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let raf = 0, last = performance.now(), w = 0, h = 0, dpr = 1;
    const fit = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, cv.clientWidth); h = Math.max(1, cv.clientHeight);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current(ctx, w, h, dt, now / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [canvasRef]);
}
