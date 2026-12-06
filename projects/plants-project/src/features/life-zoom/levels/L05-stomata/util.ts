/** Small pure helpers for the L04 scene (no React). */
export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const damp = (cur: number, target: number, lambda: number, dt: number) => lerp(cur, target, 1 - Math.exp(-lambda * dt));

/** deterministic hash → [0,1) */
export function hash(i: number, cyc: number, k: number) {
  const s = Math.sin(i * 12.9898 + cyc * 78.233 + k * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
/** seeded rng (mulberry32) */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** write a TRS (uniform/axis scale, Y-rotation only) matrix into a column-major Float32Array */
export function putTS(arr: Float32Array, i: number, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  const o = i * 16;
  arr[o] = sx; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
  arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
  arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = sz; arr[o + 11] = 0;
  arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
}
/** matrix with rotation about Y then translate + scale (for static irregular cells) */
export function putTRS(arr: Float32Array, i: number, x: number, y: number, z: number, ry: number, sx: number, sy: number, sz: number) {
  const c = Math.cos(ry), s = Math.sin(ry), o = i * 16;
  arr[o] = c * sx; arr[o + 1] = 0; arr[o + 2] = -s * sx; arr[o + 3] = 0;
  arr[o + 4] = 0; arr[o + 5] = sy; arr[o + 6] = 0; arr[o + 7] = 0;
  arr[o + 8] = s * sz; arr[o + 9] = 0; arr[o + 10] = c * sz; arr[o + 11] = 0;
  arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
}
/** matrix rotated +90° about X (cylinder axis Y → Z) with translate, uniform radius scale r, length scale l */
export function putAlongZ(arr: Float32Array, i: number, x: number, y: number, z: number, r: number, l: number) {
  const o = i * 16;
  arr[o] = r; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
  arr[o + 4] = 0; arr[o + 5] = 0; arr[o + 6] = l; arr[o + 7] = 0;
  arr[o + 8] = 0; arr[o + 9] = -r; arr[o + 10] = 0; arr[o + 11] = 0;
  arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1;
}

/** wavelength (nm) → hex colour (visible light approximation) */
export function wavelengthHex(nm: number | null): string {
  if (nm === null) return '#fff4c2';
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm <= 780) { r = 1; }
  const h = (v: number) => Math.round(255 * Math.pow(clamp(v), 0.8)).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}
const gauss = (x: number, m: number, s: number) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
/** fraction of photons of this colour absorbed by a whole leaf (blue/red peaks, green weaker) */
export function leafAbsorbance(nm: number | null) {
  if (nm === null) return 0.86;
  return clamp(0.68 + 0.27 * Math.max(gauss(nm, 445, 38), gauss(nm, 665, 32)), 0.5, 0.97);
}
/** effective light 0–1 (mirrors the base sim: night scales light by a sine of the hour when auto day/night is on) */
export function effectiveLight(lightPct: number, autoDayNight: boolean, hour: number) {
  const day = autoDayNight ? Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)) : 1;
  return clamp((lightPct / 100) * day);
}
export const QSCALE = { low: 0.45, medium: 0.75, high: 1 } as const;
