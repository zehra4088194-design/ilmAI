import { rgba } from "./color.ts";

export function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A static field of n stars in unit square: [x, y, size, alpha] * n. */
export function makeStarfield(n: number, seed = 5): Float32Array {
  const rnd = mulberry(seed);
  const f = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    f[i * 4] = rnd();
    f[i * 4 + 1] = rnd();
    f[i * 4 + 2] = 0.4 + rnd() * rnd() * 1.4;
    f[i * 4 + 3] = 0.25 + rnd() * 0.6;
  }
  return f;
}

/** Draw a starfield in two alpha buckets (few state changes). */
export function drawStarfield(ctx: CanvasRenderingContext2D, w: number, h: number, f: Float32Array, dx = 0, dy = 0) {
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? "rgba(220,230,255,0.45)" : "rgba(255,255,255,0.85)";
    ctx.beginPath();
    for (let i = 0; i < f.length; i += 4) {
      const bright = f[i + 3]! > 0.6;
      if (bright !== (pass === 1)) continue;
      const x = (((f[i]! * w + dx) % w) + w) % w;
      const y = (((f[i + 1]! * h + dy) % h) + h) % h;
      const s = f[i + 2]!;
      ctx.rect(x, y, s, s);
    }
    ctx.fill();
  }
}

/** Soft glowing disc. */
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: readonly [number, number, number], alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(rgb, alpha));
  g.addColorStop(0.35, rgba(rgb, alpha * 0.35));
  g.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A star disc with limb darkening and corona glow. */
export function drawStarDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: readonly [number, number, number], glowScale = 3.2) {
  glow(ctx, x, y, r * glowScale, rgb, 0.55);
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.55, rgba(rgb, 1));
  g.addColorStop(1, rgba([Math.round(rgb[0] * 0.72), Math.round(rgb[1] * 0.62), Math.round(rgb[2] * 0.55)], 1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export const TAU = Math.PI * 2;
export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
