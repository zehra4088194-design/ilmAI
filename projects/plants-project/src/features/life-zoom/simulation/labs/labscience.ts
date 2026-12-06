/** Pure, deterministic science for the five virtual labs (no React). Re-uses the photosynthesis model so labs and sliders agree. */
import type { SimInputs } from '../../core/types';
import { evaluate, spectral } from '../model';

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ───────── a) Ingenhousz: Hydrilla/Elodea, bubbles per minute vs lamp distance ───────── */
export const ING_DISTANCES = [10, 20, 30, 40, 50] as const; // cm
/** Lamp output chosen so a bench lamp gives ≈ 3400 µmol m⁻² s⁻¹ at 10 cm and falls with 1/d². */
export const lampPar = (dCm: number) => 1500 * (15 / dCm) ** 2;
export const inverseSquare = (dCm: number) => 1e4 / (dCm * dCm); // relative intensity ∝ 1/d² (shown ×10⁻⁴ cm⁻²)
const BASE: SimInputs = { lightPct: 100, co2Ppm: 420, tempC: 25, waterPct: 100, hourOfDay: 12, wavelengthNm: null, plantType: 'c3', autoDayNight: false };
/** O₂ evolved (µmol m⁻² s⁻¹) by the leaf-equivalent; tap water has little free CO₂, 0.5 % NaHCO₃ supplies HCO₃⁻/CO₂. */
export function ingO2(dCm: number | null, nahco3: boolean): number {
  const par = dCm === null ? 0 : lampPar(dCm);
  const d = evaluate({ ...BASE, co2Ppm: nahco3 ? 900 : 180 }, { lightFrac: par / 2000 });
  return Math.max(0, d.netRate + d.respiration);
}
export function ingBubbles(dCm: number | null, nahco3: boolean): number {
  if (dCm === null) return 0;
  const o2 = ingO2(dCm, nahco3);
  const r = mulberry32(dCm * 31 + (nahco3 ? 7 : 3))();
  return Math.max(0, Math.round(2.4 * o2 + (r - 0.5) * 2)); // ±1 bubble counting error
}

/* ───────── b) Sachs ───────── */
export interface SachsRegion { light: boolean; chlorophyll: boolean }
export const hasStarch = (r: SachsRegion) => r.light && r.chlorophyll;
export const IODINE = { starch: '#14173f', none: '#b8791f' }; // blue-black vs yellow-brown

/* ───────── c) Engelmann ───────── */
export const ENG_BANDS = [
  { id: 'violet', from: 400, to: 450, color: '#7c3aed' },
  { id: 'blue', from: 450, to: 495, color: '#2563eb' },
  { id: 'green', from: 495, to: 570, color: '#22c55e' },
  { id: 'yellow', from: 570, to: 620, color: '#eab308' },
  { id: 'red', from: 620, to: 700, color: '#dc2626' },
] as const;
export const ENG_TOTAL = 300;
export function engPositions(seed = 1882): { nm: number; dy: number; bg: boolean }[] {
  const r = mulberry32(seed);
  const xs: number[] = [], cdf: number[] = [];
  let acc = 0;
  for (let nm = 400; nm <= 700; nm += 1) { acc += spectral(nm) + 0.015; xs.push(nm); cdf.push(acc); }
  const out: { nm: number; dy: number; bg: boolean }[] = [];
  for (let k = 0; k < ENG_TOTAL; k++) {
    const bg = r() < 0.1; // a few bacteria are simply not near any O₂ source
    const u = r() * acc;
    const idx = cdf.findIndex((c) => c >= u);
    out.push({ nm: bg ? 400 + r() * 300 : xs[Math.max(0, idx)] + (r() - 0.5), dy: (r() - 0.5) * 2, bg });
  }
  return out;
}
export function engCounts(): Record<string, number> {
  const c: Record<string, number> = {};
  const pos = engPositions();
  for (const b of ENG_BANDS) c[b.id] = pos.filter((p) => !p.bg && p.nm >= b.from && p.nm < b.to).length;
  return c;
}
/** nm → css colour (visible spectrum) */
export function nmToRgb(nm: number): string {
  let r = 0, g = 0, b = 0;
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm <= 700) { r = 1; }
  const f = nm < 420 ? 0.3 + (0.7 * (nm - 380)) / 40 : nm > 680 ? 0.3 + (0.7 * (700 - nm)) / 20 : 1;
  const c = (v: number) => Math.round(255 * Math.pow(Math.max(0, v * f), 0.8));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

/* ───────── d) Chromatography ───────── */
export const FRONT_MOVED_CM = 8.0; // solvent front travels 8.0 cm above the baseline
export const BASELINE_CM = 2.0;
export const PIGMENTS = [
  { id: 'carotene', dist: 7.8, color: '#f59e0b' },
  { id: 'xanthophyll', dist: 5.8, color: '#eab308' },
  { id: 'chla', dist: 4.8, color: '#0f766e' },
  { id: 'chlb', dist: 3.6, color: '#65a30d' },
] as const;
export const rf = (dist: number, front = FRONT_MOVED_CM) => dist / front;
export const roundRf = (x: number) => Math.round(x * 100) / 100;

/* ───────── e) Limiting factors ───────── */
export type LimVar = 'light' | 'co2' | 'temp' | 'water';
export const LIM_LEVELS: Record<LimVar, number[]> = {
  light: [0, 10, 20, 30, 45, 60, 80, 100],
  co2: [100, 200, 300, 420, 600, 800, 1100, 1500],
  temp: [5, 10, 15, 20, 25, 30, 35, 40, 45],
  water: [0, 10, 20, 30, 40, 60, 80, 100],
};
export interface LimFixed { light: number; co2: number; temp: number; water: number }
export const LIM_RUN1: LimFixed = { light: 60, co2: 420, temp: 25, water: 100 };
/** the factor the student relaxes in run 2 */
export const LIM_RELAX: Record<LimVar, { key: keyof LimFixed; to: number }> = {
  light: { key: 'co2', to: 1000 }, co2: { key: 'light', to: 100 }, temp: { key: 'co2', to: 1000 }, water: { key: 'co2', to: 1000 },
};
export function limRate(v: LimVar, x: number, fixed: LimFixed): number {
  const f = { ...fixed, [v]: x };
  const inp: SimInputs = { ...BASE, co2Ppm: Math.max(20, f.co2), tempC: f.temp, waterPct: f.water };
  return evaluate(inp, { lightFrac: f.light / 100 }).netRate;
}
export function limCurve(v: LimVar, fixed: LimFixed, n = 61): { x: number; y: number }[] {
  const lv = LIM_LEVELS[v], a = lv[0], c = lv[lv.length - 1];
  return Array.from({ length: n }, (_, k) => { const x = a + ((c - a) * k) / (n - 1); return { x, y: limRate(v, x, fixed) }; });
}
/** x where the curve first reaches 90 % of its range (monotone factors) or the optimum (temperature). */
export function limAnswer(v: LimVar, fixed: LimFixed): number {
  const pts = limCurve(v, fixed, 241);
  const ys = pts.map((p) => p.y), hi = Math.max(...ys), lo = Math.min(...ys);
  if (v === 'temp') return pts[ys.indexOf(hi)].x;
  return pts.find((p) => p.y >= lo + 0.9 * (hi - lo))!.x;
}
export const LIM_TOL: Record<LimVar, number> = { light: 12, co2: 220, temp: 4, water: 12 };
