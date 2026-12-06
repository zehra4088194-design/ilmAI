import { useEffect, useRef, useState, type ReactNode } from "react";

export const COL = {
  bg: "#07090c",
  surface: "#12171c",
  fg: "#e7e2d6",
  muted: "#8d948c",
  primary: "#e3a445",
  border: "#2c353d",
  blue: "#8eb6c6",
  green: "#73967a",
  clay: "#c46b5a",
  orange: "#d08a4c",
};

export function useReducedMotion(): boolean {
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

/** Keeps the latest value in a ref so draw loops never need to be re-created. */
export function useLatest<T>(v: T): { current: T } {
  const r = useRef(v);
  r.current = v;
  return r;
}

export type DrawFn = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => void;
type PointerInfo = { x: number; y: number; w: number; h: number };

/** Canvas with DPR scaling, ResizeObserver and one rAF loop. `dt` is 0 while paused (the frame is still redrawn). */
export function CanvasStage(props: {
  draw: DrawFn;
  playing: boolean;
  className?: string;
  onPointer?: (p: PointerInfo) => void;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useLatest(props.draw);
  const playRef = useLatest(props.playing);
  const ptrRef = useLatest(props.onPointer);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, cv.clientWidth);
      h = Math.max(1, cv.clientHeight);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      drawRef.current(ctx, w, h, playRef.current ? dt : 0);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [drawRef, playRef]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={props.label ?? "simulation"}
      className={`block w-full touch-none rounded-lg border border-border bg-bg ${props.className ?? "h-[42vh] min-h-[260px]"}`}
      onPointerDown={(e) => {
        const f = ptrRef.current;
        if (!f) return;
        const r = e.currentTarget.getBoundingClientRect();
        const w = e.currentTarget.clientWidth, h = e.currentTarget.clientHeight;
        f({ x: (e.clientX - r.left) * w / Math.max(1, r.width), y: (e.clientY - r.top) * h / Math.max(1, r.height), w, h });
      }}
    />
  );
}

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  fmt?: (v: number) => string;
  disabled?: boolean;
}) {
  const f = props.fmt ?? ((v: number) => String(v));
  return (
    <label className="flex flex-col gap-0.5 text-xs text-muted">
      <span className="flex justify-between">
        <span>{props.label}</span>
        <span className="font-mono text-fg">{f(props.value)}</span>
      </span>
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step}
        value={props.value}
        disabled={props.disabled}
        onChange={(e) => props.onChange(Number(e.target.value))}
        className="min-h-11 w-full"
      />
    </label>
  );
}

export function Chips<T extends string>(props: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist">
      {props.options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={props.value === o.id}
          onClick={() => props.onChange(o.id)}
          className={`min-h-11 min-w-11 shrink-0 rounded-lg border px-2.5 text-sm ${
            props.value === o.id ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface-2 hover:border-primary/40"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Btn(props: { onClick: () => void; children: ReactNode; primary?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={props.disabled}
      onClick={props.onClick}
      className={`min-h-11 min-w-11 rounded-lg border px-3 text-sm disabled:opacity-40 ${
        props.primary ? "border-primary bg-primary font-medium text-primary-fg" : "border-border bg-surface-2 hover:border-primary/40"
      }`}
    >
      {props.children}
    </button>
  );
}

export function Stat(props: { k: string; v: string; hot?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-2 py-1">
      <div className="text-[10px] uppercase tracking-wide text-muted">{props.k}</div>
      <div className={`font-mono text-sm ${props.hot ? "text-primary" : ""}`}>{props.v}</div>
    </div>
  );
}
export const Stats = (p: { children: ReactNode }) => <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">{p.children}</div>;
export const Note = (p: { children: ReactNode }) => <p className="text-[11px] leading-snug text-muted">{p.children}</p>;
export const Card = (p: { children: ReactNode; title?: string }) => (
  <section className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-2.5">
    {p.title ? <h3 className="text-sm font-medium">{p.title}</h3> : null}
    {p.children}
  </section>
);
export function Bar(props: { label: string; value: number; max: number; color?: string; text: string }) {
  return (
    <div className="flex flex-col gap-0.5 text-xs">
      <div className="flex justify-between text-muted">
        <span>{props.label}</span>
        <span className="font-mono text-fg">{props.text}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded bg-surface-2">
        <div className="h-full rounded" style={{ width: `${Math.max(0, Math.min(100, (props.value / props.max) * 100))}%`, background: props.color ?? COL.primary }} />
      </div>
    </div>
  );
}

// ---- Canvas helpers (no allocation in hot paths) ----
export function clear(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.fillStyle = COL.bg;
  c.fillRect(0, 0, w, h);
}
export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, 6.283185307179586);
  c.fill();
}
export function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, color = COL.muted, align: CanvasTextAlign = "left", size = 11): void {
  c.fillStyle = color;
  c.font = `${size}px ui-sans-serif, system-ui, sans-serif`;
  c.textAlign = align;
  c.fillText(text, x, y);
}
export type Ring = { buf: Float32Array; n: number; head: number };
export const ring = (cap: number): Ring => ({ buf: new Float32Array(cap), n: 0, head: 0 });
export function push(r: Ring, v: number): void {
  r.buf[r.head] = v;
  r.head = (r.head + 1) % r.buf.length;
  if (r.n < r.buf.length) r.n++;
}
export const clearRing = (r: Ring): void => {
  r.n = 0;
  r.head = 0;
};
/** Plot ring buffers as lines in the box (x,y,w,h). Range auto if min/max undefined. */
export function plotRings(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  series: { r: Ring; color: string }[],
  title: string,
  lo?: number,
  hi?: number,
): void {
  c.strokeStyle = COL.border;
  c.lineWidth = 1;
  c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  label(c, title, x + 4, y + 12);
  let mn = lo ?? Infinity;
  let mx = hi ?? -Infinity;
  if (lo === undefined || hi === undefined) {
    for (const s of series) for (let i = 0; i < s.r.n; i++) {
      const v = s.r.buf[i];
      if (lo === undefined && v < mn) mn = v;
      if (hi === undefined && v > mx) mx = v;
    }
  }
  if (!(mx > mn)) {
    mn -= 1;
    mx += 1;
  }
  const pad = (mx - mn) * 0.08;
  mn -= pad;
  mx += pad;
  for (const s of series) {
    const cap = s.r.buf.length;
    if (s.r.n < 2) continue;
    c.strokeStyle = s.color;
    c.lineWidth = 1.5;
    c.beginPath();
    const start = s.r.n < cap ? 0 : s.r.head;
    for (let i = 0; i < s.r.n; i++) {
      const v = s.r.buf[(start + i) % cap];
      const px = x + (i / (cap - 1)) * (w - 2) + 1;
      const py = y + h - 2 - ((v - mn) / (mx - mn)) * (h - 4);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
  }
}
export const fmtN = (v: number, d = 3): string => (Number.isFinite(v) ? (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-3 && v !== 0) ? v.toExponential(2) : v.toFixed(d)) : "∞");
