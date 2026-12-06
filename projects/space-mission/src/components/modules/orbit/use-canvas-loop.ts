import { useEffect, useRef } from "react";
import { observeSceneActivity } from "../scene-activity";

export type Frame = { ctx: CanvasRenderingContext2D; w: number; h: number; dt: number; dpr: number; t: number };

export function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Own canvas + rAF loop with DPR scaling (capped at 2) and resize handling. `draw` is called every frame with the
 * real elapsed time (clamped to 50 ms so a background tab does not explode the simulation).
 */
export function useCanvasLoop(draw: (f: Frame) => void, deps: unknown[] = []) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let t = 0;
    let active = false;
    let w = 0,
      h = 0,
      dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, Math.floor(canvas.clientWidth)); // layout size (transform-proof: the zoom world scales layers)
      h = Math.max(1, Math.floor(canvas.clientHeight));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      // Resizing clears the buffer, even when the leaving scene is frozen.
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current({ ctx, w, h, dt: 0, dpr, t });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const tick = (now: number) => {
      raf = 0;
      if (!active) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRef.current({ ctx, w, h, dt, dpr, t });
      raf = requestAnimationFrame(tick);
    };
    const stopActivity = observeSceneActivity(canvas, (next) => {
      active = next;
      if (!active) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    return () => {
      stopActivity();
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return canvasRef;
}
