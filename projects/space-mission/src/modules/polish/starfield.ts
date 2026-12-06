// Multi-layer parallax star field. Pure maths + seeded generation; drawing lives in runtime.ts.
import { mulberry } from "./audio-theory.ts";
import type { QualityTier } from "./settings.ts";

export type StarLayer = {
  /** 0 = infinitely far (never moves), 1 = moves with the world. Small values read as deep background. */
  depth: number;
  /** x, y in [0,1); r px; a base alpha; phase; speed rad/s; warm 0..1 (colour temperature) */
  data: Float32Array;
  count: number;
};
export const STRIDE = 6;

export const LAYER_DEPTHS = [0.04, 0.11, 0.24];
export const LAYER_COUNTS: Record<QualityTier, number[]> = {
  high: [130, 80, 44],
  med: [90, 52],
  low: [60],
};

export function makeLayers(tier: QualityTier, seed = 4242): StarLayer[] {
  const counts = LAYER_COUNTS[tier];
  const rand = mulberry(seed);
  return counts.map((count, li) => {
    const data = new Float32Array(count * STRIDE);
    const depth = LAYER_DEPTHS[li]!;
    for (let i = 0; i < count; i++) {
      const o = i * STRIDE;
      data[o] = rand();
      data[o + 1] = rand();
      // nearer layers: slightly larger, brighter
      data[o + 2] = 0.35 + li * 0.25 + rand() * (0.5 + li * 0.35);
      data[o + 3] = 0.22 + rand() * 0.45 + li * 0.08;
      data[o + 4] = rand() * Math.PI * 2;
      data[o + 5] = 0.6 + rand() * 2.4;
    }
    return { depth, data, count };
  });
}

/** Wrap v into [0, size). */
export const wrap = (v: number, size: number) => ((v % size) + size) % size;

/**
 * Screen position of a star. `originX/Y` is where the world origin currently is on screen (relative to its
 * rest position) so panning the camera moves it; `depth` scales that motion.
 */
export function starScreen(u: number, v: number, depth: number, originX: number, originY: number, tileW: number, tileH: number) {
  return { x: wrap(u * tileW + originX * depth, tileW), y: wrap(v * tileH + originY * depth, tileH) };
}

/** Twinkle multiplier in [1-amount, 1]. */
export function twinkle(phase: number, speed: number, t: number, amount: number) {
  return 1 - amount + amount * (0.5 + 0.5 * Math.sin(t * speed + phase));
}

/** Warm/cool tint from the 0..1 colour value: cool blue-white -> white -> warm amber. Returns an rgb() string. */
export function starTint(k: number): string {
  const r = Math.round(200 + 55 * k);
  const g = Math.round(215 + 20 * (1 - Math.abs(k - 0.5) * 2));
  const b = Math.round(255 - 70 * k);
  return `rgb(${r},${g},${b})`;
}
