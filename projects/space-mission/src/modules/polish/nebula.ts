// Procedural nebula texture: layered value-noise (fBm) clouds over a tinted sky. Pure; returns RGBA bytes.
import type { NebulaPalette } from "./palettes.ts";

function hash(ix: number, iy: number, seed: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 2D value noise in [0,1). */
export function valueNoise(x: number, y: number, seed: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal Brownian motion, normalised to ~[0,1]. */
export function fbm(x: number, y: number, seed: number, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(x * f, y * f, seed + o * 101);
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

const band = (v: number, lo: number, hi: number) => {
  const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

/**
 * Render a w*h RGBA texture. Three cloud fields (one per palette tint) are thresholded into soft wisps and
 * added over the base sky. Alpha is 255 everywhere (the caller scales opacity when drawing).
 */
export function nebulaPixels(w: number, h: number, palette: NebulaPalette, seed = 7): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h * 4);
  const [br, bg, bb] = palette.base;
  const s = palette.strength;
  const scale = 3.2 / Math.max(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = x * scale;
      const ny = y * scale;
      // domain warp for wispy, non-blobby shapes
      const wx = nx + 1.6 * (fbm(nx + 5.2, ny + 1.3, seed, 3) - 0.5);
      const wy = ny + 1.6 * (fbm(nx + 8.7, ny + 2.8, seed + 9, 3) - 0.5);
      let r = br;
      let g = bg;
      let b = bb;
      for (let k = 0; k < 3; k++) {
        const v = fbm(wx * (1 + k * 0.45) + k * 13.7, wy * (1 + k * 0.45) - k * 7.1, seed + 31 * (k + 1), 4);
        const d = band(v, 0.5 - k * 0.02, 0.86) * s * (k === 0 ? 1 : 0.7);
        const c = palette.clouds[k]!;
        r += c[0] * d;
        g += c[1] * d;
        b += c[2] * d;
      }
      const i = (y * w + x) * 4;
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = 255;
    }
  }
  return out;
}
