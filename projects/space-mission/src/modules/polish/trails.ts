// Orbit-trail overlay styles. They are drawn on our overlay canvas above the sim's own (classic) trail.
// Pure helpers are unit-tested; draw() only needs a 2D context and plain data.
import { OKABE_ITO } from "./palettes.ts";
import type { TrailStyle } from "./settings.ts";

export type TrailBody = {
  id: number;
  color: string;
  trail: Float32Array;
  trailHead: number;
  trailLen: number;
};
export type View = { ox: number; oy: number; zoom: number };

/** Sim trail ring-buffer capacity (mirror of TRAIL_CAP in src/lib/sim/constants.ts). */
export const SIM_TRAIL_CAP = 360;

/** Index of the k-th oldest point (k=0 oldest ... len-1 newest) in a ring buffer. */
export const ringIndex = (head: number, len: number, k: number, cap: number) => (head - len + k + cap * 2) % cap;

/** Draw every `stride`-th point so the total stays within the budget. */
export function trailStride(totalPoints: number, budget: number) {
  return Math.max(1, Math.ceil(totalPoints / Math.max(1, budget)));
}

/** Slow -> fast as blue -> yellow (sequential, colour-vision safe). t in [0,1]. */
export function speedColor(t: number, cvd: boolean): string {
  const k = Math.min(1, Math.max(0, t));
  if (cvd) {
    // Okabe-Ito blue #0072B2 -> yellow #F0E442
    const r = Math.round(0 + 240 * k);
    const g = Math.round(114 + 114 * k);
    const b = Math.round(178 - 110 * k);
    return `rgb(${r},${g},${b})`;
  }
  const hue = 210 - 170 * k; // blue -> amber/orange
  return `hsl(${hue.toFixed(0)} 85% ${55 + 8 * k}%)`;
}

export const cvdTrailColor = (id: number) => OKABE_ITO[Math.abs(id) % OKABE_ITO.length]!;

export type DrawOpts = { style: TrailStyle; cvd: boolean; cap: number | null; pointBudget: number; reduced: boolean };

/** Returns how many points were drawn (for perf stats / tests with a fake context). */
export function drawTrailStyle(ctx: CanvasRenderingContext2D, bodies: readonly TrailBody[], view: View, opts: DrawOpts): number {
  if (opts.style === "classic") return 0;
  let total = 0;
  for (const b of bodies) total += Math.min(b.trailLen, opts.cap ?? SIM_TRAIL_CAP);
  if (total === 0) return 0;
  const stride = trailStride(total, opts.pointBudget);
  const { ox, oy, zoom } = view;
  let drawn = 0;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const b of bodies) {
    const len = Math.min(b.trailLen, opts.cap ?? SIM_TRAIL_CAP);
    if (len < 3) continue;
    const first = b.trailLen - len; // skip the oldest points beyond the cap
    const color = opts.cvd ? cvdTrailColor(b.id) : b.color;
    switch (opts.style) {
      case "glow": {
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = color;
        for (const [w, a] of [[7, 0.05], [3.2, 0.12]] as const) {
          ctx.lineWidth = w;
          ctx.globalAlpha = a;
          ctx.beginPath();
          for (let k = 0; k < len; k += stride) {
            const i = ringIndex(b.trailHead, b.trailLen, first + k, SIM_TRAIL_CAP);
            const x = ox + b.trail[i * 2]! * zoom;
            const y = oy + b.trail[i * 2 + 1]! * zoom;
            if (k === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            drawn++;
          }
          ctx.stroke();
        }
        break;
      }
      case "comet": {
        // bright, tapering tail over the newest ~40% of the trail, in 6 steps
        const tail = Math.max(4, Math.floor(len * 0.4));
        const chunks = 6;
        const per = Math.max(2, Math.ceil(tail / chunks));
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = color;
        for (let c = 0; c < chunks; c++) {
          const from = len - tail + c * per;
          const to = Math.min(len - 1, from + per);
          if (to <= from) continue;
          const f = (c + 1) / chunks;
          ctx.lineWidth = 0.8 + 3.2 * f * Math.min(1.4, zoom + 0.3);
          ctx.globalAlpha = 0.08 + 0.5 * f * f;
          ctx.beginPath();
          for (let k = from; k <= to; k += stride) {
            const i = ringIndex(b.trailHead, b.trailLen, first + k, SIM_TRAIL_CAP);
            const x = ox + b.trail[i * 2]! * zoom;
            const y = oy + b.trail[i * 2 + 1]! * zoom;
            if (k === from) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            drawn++;
          }
          ctx.stroke();
        }
        break;
      }
      case "dotted": {
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = color;
        const step = Math.max(5, stride * 4);
        for (let k = 0; k < len; k += step) {
          const i = ringIndex(b.trailHead, b.trailLen, first + k, SIM_TRAIL_CAP);
          const f = k / len;
          ctx.globalAlpha = 0.15 + 0.7 * f;
          const r = 0.9 + 1.3 * f;
          ctx.fillRect(ox + b.trail[i * 2]! * zoom - r, oy + b.trail[i * 2 + 1]! * zoom - r, r * 2, r * 2);
          drawn++;
        }
        break;
      }
      case "speed": {
        // colour by local speed in short runs; one stroke per run to keep the call count low
        ctx.globalCompositeOperation = "source-over";
        ctx.lineWidth = 2;
        const run = Math.max(6, stride * 6);
        let px = 0;
        let py = 0;
        for (let k = 0; k < len; k += stride) {
          const i = ringIndex(b.trailHead, b.trailLen, first + k, SIM_TRAIL_CAP);
          const x = b.trail[i * 2]!;
          const y = b.trail[i * 2 + 1]!;
          if (k % run === 0) {
            if (k > 0) ctx.stroke();
            const d = k === 0 ? 0 : Math.hypot(x - px, y - py) / stride;
            ctx.strokeStyle = speedColor(Math.min(1, d / 14), opts.cvd);
            ctx.globalAlpha = 0.25 + 0.6 * (k / len);
            ctx.beginPath();
            ctx.moveTo(ox + px * zoom, oy + py * zoom);
          }
          ctx.lineTo(ox + x * zoom, oy + y * zoom);
          px = x;
          py = y;
          drawn++;
        }
        ctx.stroke();
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  return drawn;
}
