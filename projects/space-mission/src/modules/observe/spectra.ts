import { blackbodyRGB, planckRadiance, wienPeak } from "./physics.ts";

export type LineKind = "absorption" | "emission";
export type Line = { el: string; name: string; nm: number; strong?: boolean };

/** Rest wavelengths in air (nm). Standard lab values, rounded. */
export const LINES: Line[] = [
  { el: "H", name: "Hα", nm: 656.28, strong: true },
  { el: "H", name: "Hβ", nm: 486.13, strong: true },
  { el: "H", name: "Hγ", nm: 434.05 },
  { el: "H", name: "Hδ", nm: 410.17 },
  { el: "He", name: "He I", nm: 587.56 },
  { el: "He", name: "He I", nm: 447.15 },
  { el: "He+", name: "He II", nm: 468.57, strong: true },
  { el: "Ca+", name: "Ca II K", nm: 393.37, strong: true },
  { el: "Ca+", name: "Ca II H", nm: 396.85, strong: true },
  { el: "Na", name: "Na I D2", nm: 588.99, strong: true },
  { el: "Na", name: "Na I D1", nm: 589.59 },
  { el: "Mg", name: "Mg I b2", nm: 517.27 },
  { el: "Mg", name: "Mg I b1", nm: 518.36 },
  { el: "Fe", name: "Fe I", nm: 404.58 },
  { el: "Fe", name: "Fe I", nm: 438.35 },
  { el: "Fe", name: "Fe I", nm: 495.76 },
  { el: "Fe", name: "Fe I", nm: 527.04 },
  { el: "TiO", name: "TiO band", nm: 705.4 },
  { el: "TiO", name: "TiO band", nm: 620.6 },
];

export const ELEMENTS: { id: string; label: string; color: string }[] = [
  { id: "H", label: "Hydrogen", color: "#e3a445" },
  { id: "He", label: "Helium", color: "#8eb6c6" },
  { id: "He+", label: "Ionised He", color: "#b69cf0" },
  { id: "Ca+", label: "Calcium (II)", color: "#e36a4a" },
  { id: "Na", label: "Sodium", color: "#e8d26a" },
  { id: "Mg", label: "Magnesium", color: "#73967a" },
  { id: "Fe", label: "Iron", color: "#d08a4c" },
  { id: "TiO", label: "Titanium oxide", color: "#c46b5a" },
];

/** Emission-line gases (nebulae): [O III], [N II], [S II], [O II] are forbidden lines. */
export const EMISSION_LINES: Line[] = [
  { el: "H", name: "Hα", nm: 656.28, strong: true },
  { el: "H", name: "Hβ", nm: 486.13, strong: true },
  { el: "H", name: "Hγ", nm: 434.05 },
  { el: "N+", name: "[N II]", nm: 654.8 },
  { el: "N+", name: "[N II]", nm: 658.34, strong: true },
  { el: "S+", name: "[S II]", nm: 671.6 },
  { el: "S+", name: "[S II]", nm: 673.1 },
  { el: "O++", name: "[O III]", nm: 495.89 },
  { el: "O++", name: "[O III]", nm: 500.68, strong: true },
  { el: "O+", name: "[O II]", nm: 372.7 },
  { el: "He", name: "He I", nm: 587.56 },
];

export const NEBULA_ELEMENTS: { id: string; label: string; color: string }[] = [
  { id: "H", label: "Hydrogen", color: "#e3a445" },
  { id: "He", label: "Helium", color: "#8eb6c6" },
  { id: "O++", label: "[O III]", color: "#73967a" },
  { id: "O+", label: "[O II]", color: "#b69cf0" },
  { id: "N+", label: "[N II]", color: "#e36a4a" },
  { id: "S+", label: "[S II]", color: "#d08a4c" },
];

export const CLASS_TEMPS: Record<string, number> = { O: 35000, B: 20000, A: 9500, F: 6800, G: 5800, K: 4500, M: 3300 };
export const CLASS_ORDER = ["O", "B", "A", "F", "G", "K", "M"];
export function classFromTemp(T: number): string {
  if (T >= 30000) return "O";
  if (T >= 10000) return "B";
  if (T >= 7500) return "A";
  if (T >= 6000) return "F";
  if (T >= 5200) return "G";
  if (T >= 3700) return "K";
  return "M";
}

type Curve = { Tc: number; width: number; depth: number };
// Strength vs temperature: Gaussian in log10(T). Simplified from the Saha-Boltzmann behaviour (teaching model).
const CURVES: Record<string, Curve> = {
  H: { Tc: 9500, width: 0.3, depth: 0.85 },
  He: { Tc: 20000, width: 0.22, depth: 0.5 },
  "He+": { Tc: 38000, width: 0.14, depth: 0.45 },
  "Ca+": { Tc: 4800, width: 0.38, depth: 0.8 },
  Na: { Tc: 4200, width: 0.28, depth: 0.6 },
  Mg: { Tc: 5000, width: 0.4, depth: 0.45 },
  Fe: { Tc: 5400, width: 0.45, depth: 0.4 },
  TiO: { Tc: 3200, width: 0.1, depth: 0.55 },
};
export function lineStrength(el: string, T: number): number {
  const c = CURVES[el];
  if (!c) return 0;
  const d = (Math.log10(T) - Math.log10(c.Tc)) / c.width;
  return c.depth * Math.exp(-0.5 * d * d);
}

export const SPEC_MIN = 380;
export const SPEC_MAX = 750;

/** Visible-range spectrum sampled at n points: [0..1] flux per pixel, normalised to the continuum maximum. */
export function absorptionSpectrum(T: number, n: number, z = 0, sigmaNm = 1.4): Float32Array {
  const out = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const nm = SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * i) / (n - 1);
    out[i] = planckRadiance(nm * 1e-9, T);
    if (out[i] > peak) peak = out[i];
  }
  for (let i = 0; i < n; i++) out[i] /= peak;
  for (const ln of LINES) {
    const s = lineStrength(ln.el, T);
    if (s < 0.02) continue;
    const c = ln.nm * (1 + z);
    const w = ln.el === "TiO" ? sigmaNm * 6 : sigmaNm * (ln.strong ? 1.2 : 1);
    const lo = Math.max(0, Math.floor(((c - 5 * w - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * (n - 1)));
    const hi = Math.min(n - 1, Math.ceil(((c + 5 * w - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * (n - 1)));
    for (let i = lo; i <= hi; i++) {
      const nm = SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * i) / (n - 1);
      out[i] *= 1 - s * Math.exp(-0.5 * ((nm - c) / w) ** 2);
    }
  }
  return out;
}

/** Emission spectrum of a thin hot gas: dark background plus bright lines. */
export function emissionSpectrum(n: number, z = 0, sigmaNm = 1.2): Float32Array {
  const out = new Float32Array(n);
  for (const ln of EMISSION_LINES) {
    const c = ln.nm * (1 + z);
    const amp = ln.strong ? 1 : 0.5;
    for (let i = 0; i < n; i++) {
      const nm = SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * i) / (n - 1);
      out[i] += amp * Math.exp(-0.5 * ((nm - c) / sigmaNm) ** 2);
    }
  }
  for (let i = 0; i < n; i++) out[i] = Math.min(1, out[i]);
  return out;
}

/** Local minima deeper than `minDepth` relative to a smoothed local continuum. Returns wavelengths (nm). */
export function findDips(flux: Float32Array, minDepth = 0.08): number[] {
  const n = flux.length;
  const dips: number[] = [];
  const win = Math.max(6, Math.round(n * 0.03));
  for (let i = win; i < n - win; i++) {
    let isMin = true;
    let ref = 0;
    for (let k = -win; k <= win; k++) {
      if (flux[i + k] < flux[i]) isMin = false;
      ref = Math.max(ref, flux[i + k]);
    }
    if (isMin && ref - flux[i] > minDepth * ref) dips.push(SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * i) / (n - 1));
  }
  return dips;
}

/** Match observed dips against the line list; returns element ids, strongest evidence first. */
export function identifyElements(dips: number[], z = 0, tolNm = 2.5, list: Line[] = LINES): { el: string; hits: number }[] {
  const hits = new Map<string, number>();
  for (const d of dips) {
    for (const ln of list) {
      if (Math.abs(d - ln.nm * (1 + z)) <= tolNm) {
        hits.set(ln.el, (hits.get(ln.el) ?? 0) + 1);
        break;
      }
    }
  }
  return [...hits.entries()].map(([el, h]) => ({ el, hits: h })).sort((a, b) => b.hits - a.hits);
}

/** Colour of a spectrum position, roughly (nm -> rgb). */
export function wavelengthToRGB(nm: number): [number, number, number] {
  let r = 0,
    g = 0,
    b = 0;
  if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
  else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
  else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm <= 780) { r = 1; }
  let f = 1;
  if (nm < 420) f = 0.3 + (0.7 * (nm - 380)) / 40;
  else if (nm > 700) f = 0.3 + (0.7 * (780 - nm)) / 80;
  const gm = (v: number) => Math.round(255 * Math.pow(Math.max(0, v) * f, 0.8));
  return [gm(r), gm(g), gm(b)];
}

export { blackbodyRGB, wienPeak };
