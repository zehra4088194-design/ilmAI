import { useEffect, useRef, useState, type ReactNode } from "react";

export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener?.("change", f);
    return () => m.removeEventListener?.("change", f);
  }, []);
  return r;
}

export type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number) => void;

/** Canvas with DPR scaling, resize observer and one rAF loop. `draw` may be a fresh closure every render. */
export function Stage({ draw, playing = true, speed = 1 }: { draw: DrawFn; playing?: boolean; speed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  const playRef = useRef({ playing, speed });
  drawRef.current = draw;
  playRef.current = { playing, speed };
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0, lastDraw = 0;
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, cv.clientWidth);
      h = Math.max(1, cv.clientHeight);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const loop = (now: number) => {
      const real = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { playing: p, speed: s } = playRef.current;
      if (p || now - lastDraw > 120) {
        const dt = p ? real * s : 0;
        t += dt;
        lastDraw = now;
        ctx.clearRect(0, 0, w, h);
        drawRef.current(ctx, w, h, t, dt);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full touch-none" />;
}

/** Canvas area on top, scrollable controls below (works at 390x844). */
export function ViewShell({ stage, children }: { stage: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative min-h-[200px] flex-1 overflow-hidden">{stage}</div>
      <div className="max-h-[46%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">{children}</div>
    </div>
  );
}

export function Chips<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[] }) {
  return (
    <div className="chip-row">
      {items.map((it) => (
        <button key={it.id} type="button" onClick={() => onChange(it.id)} aria-pressed={value === it.id}
          className={`min-h-11 min-w-11 shrink-0 rounded-full border px-3 text-xs ${value === it.id ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 text-fg hover:border-primary/40"}`}>
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, show, disabled }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; show?: string; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="flex justify-between text-xs text-muted"><span>{label}</span><span className="text-fg">{show ?? value}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} className="min-h-11 w-full accent-[var(--color-primary)]" />
    </label>
  );
}

export function Btn({ children, onClick, primary, disabled }: { children: ReactNode; onClick: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`min-h-11 min-w-11 rounded-lg border px-3 text-xs disabled:opacity-40 ${primary ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 hover:border-primary/40"}`}>
      {children}
    </button>
  );
}
export const Stat = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="rounded-lg border border-border bg-surface-2 px-2 py-1"><div className="text-[10px] uppercase tracking-wide text-muted">{k}</div><div className="text-sm">{v}</div></div>
);
export const Note = ({ children }: { children: ReactNode }) => <p className="text-xs leading-relaxed text-muted">{children}</p>;
export const Approx = ({ children }: { children: ReactNode }) => <p className="rounded border border-border/60 bg-bg/40 px-2 py-1 text-[11px] leading-snug text-muted">{children}</p>;

/* canvas helpers */
export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = "#e7e2d6", size = 12, align: CanvasTextAlign = "left") {
  ctx.fillStyle = color; ctx.font = `${size}px Outfit, ui-sans-serif, system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(text, x, y);
}
export function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}
export function arrow(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string, width = 2) {
  const a = Math.atan2(y1 - y0, x1 - x0), hs = 4 + width * 1.5;
  ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * hs * 0.6, y1 - Math.sin(a) * hs * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - hs * Math.cos(a - 0.45), y1 - hs * Math.sin(a - 0.45)); ctx.lineTo(x1 - hs * Math.cos(a + 0.45), y1 - hs * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
}
/** Deterministic hash noise in [0,1). */
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const stars = (ctx: CanvasRenderingContext2D, w: number, h: number, n = 60) => {
  ctx.fillStyle = "rgba(231,226,214,0.55)";
  for (let i = 0; i < n; i++) ctx.fillRect(hash(i) * w, hash(i + 99) * h, 1.2, 1.2);
};
