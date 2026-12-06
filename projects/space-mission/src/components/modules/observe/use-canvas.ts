import { useCallback, useEffect, useRef, useState } from "react";

export type DrawFn = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

/**
 * Canvas with DPR scaling and ResizeObserver. Static canvases repaint after every render;
 * animated ones run one rAF loop (frozen at t=0 when the user prefers reduced motion).
 */
export function useCanvas(draw: DrawFn, animated = false) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  const dims = useRef({ w: 0, h: 0, dpr: 1 });
  const elapsed = useRef(0);
  const reduced = usePrefersReducedMotion();

  const paint = useCallback((t: number) => {
    const c = ref.current;
    const { w, h, dpr } = dims.current;
    if (!c || !w || !h) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawRef.current(ctx, w, h, t);
  }, []);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = c.clientWidth, h = c.clientHeight;
      dims.current = { w, h, dpr };
      c.width = Math.max(1, Math.round(w * dpr));
      c.height = Math.max(1, Math.round(h * dpr));
      paint(elapsed.current);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(c);
    return () => ro.disconnect();
  }, [paint]);

  const loop = animated && !reduced;
  useEffect(() => {
    if (!loop) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += document.hidden ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      paint(elapsed.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loop, paint]);

  // repaint after every render for static canvases
  useEffect(() => {
    if (!loop) paint(elapsed.current);
  });

  return ref;
}

export const CANVAS_COLORS = {
  bg: "#0b0f13",
  surface: "#12171c",
  grid: "#2c353d",
  text: "#e7e2d6",
  muted: "#8d948c",
  primary: "#e3a445",
  danger: "#e36a4a",
  moon: "#8eb6c6",
  giant: "#73967a",
};
