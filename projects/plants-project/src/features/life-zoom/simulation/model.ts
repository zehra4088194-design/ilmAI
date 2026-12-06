/**
 * Session 8 OWNS this file. `computeSim(inputs): SimOutputs` is the frozen signature.
 * Pure + deterministic: same inputs → same outputs, no hidden state, no randomness.
 * Equations are documented in ./MODEL.md.
 */
import type { LimitingFactor, PlantType, SimInputs, SimOutputs } from '../core/types';

/* ───────────────────────── helpers ───────────────────────── */
export const FULL_SUN = 2000; // µmol photons m⁻² s⁻¹ (PAR) at 100 % light, solar noon
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const clamp01 = (x: number) => clamp(x, 0, 1);
const sstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const gauss = (x: number, c: number, s: number) => Math.exp(-0.5 * ((x - c) / s) ** 2);
const logistic01 = (x: number, mid: number, width: number) => {
  const f = (v: number) => 1 / (1 + Math.exp(-(v - mid) / width));
  return (f(x) - f(0)) / (f(100) - f(0));
};

/** Non-rectangular hyperbola: smaller root of θA² − (a+b)A + ab = 0. Light response for θ≈0.7; smooth min(a,b) for θ→1. */
export function nrh(a: number, b: number, theta: number): number {
  if (a <= 0 || b <= 0) return 0;
  const s = a + b;
  return (s - Math.sqrt(Math.max(0, s * s - 4 * theta * a * b))) / (2 * theta);
}

/* ───────────────────────── sun & spectrum ───────────────────────── */
/** Fraction of full noon sun (0–1) at hour h. Sunrise 6, sunset 18, smooth corners. */
export function daylight(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h <= 6 || h >= 18) return 0;
  const s = Math.sin((Math.PI * (h - 6)) / 12);
  return s * sstep(0, 0.15, s);
}

function rawSpectrum(nm: number): number {
  const base = 0.12 * sstep(370, 405, nm) * (1 - sstep(690, 725, nm));
  const v = base + 0.9 * gauss(nm, 437, 22) + 0.55 * gauss(nm, 415, 14) + 1.0 * gauss(nm, 675, 20) + 0.62 * gauss(nm, 640, 22);
  return v * (1 - sstep(700, 730, nm)) * sstep(375, 400, nm);
}
let SPEC_MAX = 1;
for (let nm = 380; nm <= 720; nm += 1) SPEC_MAX = Math.max(SPEC_MAX, rawSpectrum(nm));
/** Relative photosynthetic effectiveness of equal photon flux in a narrow band vs. white light (=1). Peaks ≈440 & ≈680 nm, trough ≈ green. */
export function spectral(nm: number | null): number {
  if (nm === null || nm === undefined) return 1;
  return clamp01((0.88 * rawSpectrum(nm)) / SPEC_MAX);
}
/** Weight of blue-light stomatal opening (phototropin → H⁺-ATPase → K⁺ uptake). White = 1. */
function blueWeight(nm: number | null): number {
  if (nm === null || nm === undefined) return 1;
  return 0.15 + 0.85 * gauss(nm, 450, 45);
}

/* ───────────────────────── parameters ───────────────────────── */
interface TypeParams {
  vcmax25: number; jmax25: number; vpmax25: number; vpr25: number; rd25: number;
  gmax: number; gBase: number; waterMid: number;
  topt: number; wLow: number; wHigh: number; tDen: number;
  vRef: number; jRef: number; theta: number;
}
const PARAMS: Record<PlantType, TypeParams> = {
  c3: { vcmax25: 85, jmax25: 150, vpmax25: 0, vpr25: 0, rd25: 0.75, gmax: 0.3, gBase: 0.06, waterMid: 35, topt: 25, wLow: 17, wHigh: 20, tDen: 45, vRef: 40, jRef: 165, theta: 0.7 },
  c4: { vcmax25: 60, jmax25: 260, vpmax25: 120, vpr25: 80, rd25: 1.0, gmax: 0.22, gBase: 0.05, waterMid: 30, topt: 35, wLow: 15, wHigh: 8.5, tDen: 47, vRef: 55, jRef: 286, theta: 0.8 },
  cam: { vcmax25: 40, jmax25: 70, vpmax25: 18, vpr25: 14, rd25: 0.7, gmax: 0.18, gBase: 0.002, waterMid: 12, topt: 30, wLow: 14, wHigh: 10, tDen: 46, vRef: 20, jRef: 77, theta: 0.7 },
};
export const PLANT_OPT_RANGE: Record<PlantType, [number, number]> = { c3: [20, 30], c4: [30, 40], cam: [25, 35] };

function tempFactor(p: TypeParams, T: number): number {
  const w = T < p.topt ? p.wLow : p.wHigh;
  const base = Math.exp(-(((T - p.topt) / w) ** 2));
  const den = 1 / (1 + Math.exp((T - p.tDen) / 1.6));
  return base * den;
}
const respFactor = (T: number) => Math.pow(2, (Math.min(T, 45) - 25) / 10);
const gammaStar = (T: number) => 42.75 * Math.exp(0.049 * (T - 25)); // ppm
const kmRubisco = (T: number) => 710 * Math.exp(0.045 * (T - 25)); // ppm, Kc(1+O/Ko)

/** Malate pool (0–1) of a CAM plant as a function of the clock: fills at night, empties by day. */
export function camPool(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 18 || h < 6) {
    const t = (h >= 18 ? h - 18 : h + 6) / 12;
    return (1 - Math.exp(-3 * t)) / (1 - Math.exp(-3));
  }
  return 1 - (h - 6) / 12;
}

/* ───────────────────────── evaluate ───────────────────────── */
export interface Mods {
  /** override the fraction of full sun reaching the leaf (ignores the clock) */
  lightFrac?: number;
  co2Mul?: number;
  tempAdd?: number;
  waterAdd?: number;
}
export interface Detail extends SimOutputs {
  lightFrac: number; // fraction of full noon sun on the leaf
  par: number; // µmol photons m⁻² s⁻¹ (white-equivalent, before spectral weighting)
  ci: number; // intercellular CO₂, ppm
  ca: number;
  gs: number; // stomatal conductance, mol H₂O m⁻² s⁻¹
  respiration: number;
  photorespLoss: number;
  vcRubisco: number;
  vcPepc: number;
  jPot: number;
  malate: number; // CAM pool 0–1
}

interface Ctx { T: number; rd: number; vcmax: number; jpot: number; vpmax: number; vpr: number }
interface LeafRes { vc: number; vp: number; loss: number; A: number; gross: number; jUsed: number }

function leafC3(Ci: number, c: Ctx): LeafRes {
  const G = gammaStar(c.T), Km = kmRubisco(c.T), Cc = Math.max(Ci, 1);
  const wc = (c.vcmax * Cc) / (Cc + Km);
  const wj = (c.jpot * Cc) / (4 * Cc + 8 * G);
  const vc = nrh(wc, wj, 0.98);
  const loss = (vc * G) / Cc;
  return { vc, vp: 0, loss, A: vc - loss - c.rd, gross: vc, jUsed: Math.min(c.jpot, 4 * vc + 8 * loss) };
}
function leafC4(Ci: number, c: Ctx): LeafRes {
  const G = gammaStar(c.T), Cc = Math.max(Ci, 0);
  const vp = nrh((c.vpmax * Cc) / (Cc + 80), c.vpr, 0.95);
  const wj = 0.2 * c.jpot; // (1−x)/3 with x = 0.4
  const vc = nrh(nrh(vp, c.vcmax, 0.95), wj, 0.95);
  const cbs = 3 * Cc + 2500 * (vp / Math.max(c.vpmax, 1e-6)); // CO₂ concentrated around RuBisCO (Kranz)
  const loss = (vc * G) / Math.max(cbs, 1);
  return { vc, vp, loss, A: vc - loss - c.rd, gross: vc, jUsed: Math.min(c.jpot, 5 * vc) };
}
function leafCamNight(Ci: number, c: Ctx, pool: number): LeafRes {
  const Cc = Math.max(Ci, 0);
  const fPool = 1 - 0.8 * pool * pool; // malate feedback inhibition of PEPC
  const vp = nrh((c.vpmax * Cc) / (Cc + 80), c.vpr, 0.95) * fPool;
  return { vc: 0, vp, loss: 0, A: vp - c.rd, gross: vp, jUsed: 0 };
}

/** Solve A(Ci) = gc·(Ca − Ci). A increases with Ci ⇒ a unique root; bisection is stable and has no hysteresis. */
function solveCi(A: (ci: number) => number, gc: number, Ca: number): number {
  let lo = 0, hi = Ca + 6000;
  for (let k = 0; k < 34; k++) {
    const mid = 0.5 * (lo + hi);
    if (A(mid) - gc * (Ca - mid) > 0) hi = mid; else lo = mid;
  }
  return 0.5 * (lo + hi);
}

export function evaluate(i: SimInputs, m: Mods = {}): Detail {
  const type = i.plantType;
  const P = PARAMS[type];
  const day = daylight(i.hourOfDay);
  const lightFrac = m.lightFrac !== undefined ? Math.max(0, m.lightFrac) : clamp01(i.lightPct / 100) * day;
  const par = FULL_SUN * lightFrac;
  const ipsn = par * spectral(i.wavelengthNm);
  const T = clamp(i.tempC + (m.tempAdd ?? 0), -5, 60);
  const Ca = clamp(i.co2Ppm * (m.co2Mul ?? 1), 20, 5000);
  const w = clamp(i.waterPct + (m.waterAdd ?? 0), 0, 100);
  const malate = type === 'cam' ? camPool(i.hourOfDay) : 0;

  /* stomata */
  const isStoma = par * (0.5 + 0.5 * blueWeight(i.wavelengthNm));
  const gC = 1 / (1 + Math.max(0, Ca - 420) / 1100);
  const gTemp = (0.5 + 0.5 * sstep(3, 12, T)) * (1 - 0.65 * sstep(37, 47, T));
  const gWater = logistic01(w, P.waterMid, type === 'cam' ? 6 : 8);
  let open: number;
  if (type === 'cam') {
    const nf = 1 / (1 + (isStoma / 250) ** 3); // open in the dark, shut in strong light (phase IV/II shoulders at dusk/dawn)
    open = gWater * gC * gTemp * (P.gBase + (1 - P.gBase) * nf);
  } else {
    const gL = P.gBase + (1 - P.gBase) * (1 - Math.exp(-isStoma / 250));
    open = gWater * gL * gC * gTemp;
  }
  open = clamp01(open);
  const gs = P.gmax * open;
  const gc = Math.max(gs / 1.6, 1e-4);

  /* biochemistry */
  const fT = tempFactor(P, T);
  const fNS = 0.55 + 0.45 * sstep(0, 40, w); // non-stomatal drought effect
  const rd = P.rd25 * respFactor(T);
  const jmax = P.jmax25 * fT * fNS;
  const jpot = nrh(0.3 * ipsn, jmax, P.theta);
  const ctx: Ctx = { T, rd, vcmax: P.vcmax25 * fT * fNS, jpot, vpmax: P.vpmax25 * fT * fNS, vpr: P.vpr25 * fT * fNS };

  let ci: number, vcRub = 0, vcPepc = 0, gross: number, A: number, loss: number, jUsed: number;
  if (type === 'c3') {
    ci = solveCi((x) => leafC3(x, ctx).A, gc, Ca);
    const r = leafC3(ci, ctx);
    vcRub = r.vc; gross = r.gross; A = r.A; loss = r.loss; jUsed = r.jUsed;
  } else if (type === 'c4') {
    ci = solveCi((x) => leafC4(x, ctx).A, gc, Ca);
    const r = leafC4(ci, ctx);
    vcRub = r.vc; vcPepc = r.vp; gross = r.gross; A = r.A; loss = r.loss; jUsed = r.jUsed;
  } else {
    ci = solveCi((x) => leafCamNight(x, ctx, malate).A, gc, Ca);
    const r = leafCamNight(ci, ctx, malate);
    vcPepc = r.vp; A = r.A;
    /* day-time Calvin cycle runs on malate decarboxylation behind closed stomata (internal CO₂ ≈ 1200 ppm) */
    const gcNight = Math.max((P.gmax * gWater * gC * gTemp) / 1.6, 1e-4);
    const ciN = solveCi((x) => leafCamNight(x, ctx, 0.4).A, gcNight, Ca);
    const supply = 0.9 * leafCamNight(ciN, ctx, 0.4).vp * sstep(0, 0.2, malate);
    const calv = leafC3(1200, ctx);
    vcRub = nrh(calv.vc, Math.max(supply, 1e-9), 0.9);
    loss = (vcRub * gammaStar(T)) / 1200;
    gross = vcRub + vcPepc;
    jUsed = Math.min(jpot, 4 * vcRub + 8 * loss);
  }

  const photorespirationFrac = gross > 1e-6 ? clamp01(loss / gross) : 0;
  return {
    grossRate: gross,
    netRate: A,
    photorespirationFrac,
    stomatalOpenness: open,
    limiting: 'none',
    o2Evolution: clamp01(jUsed / P.jRef),
    lightReactionActivity: clamp01(jpot / P.jRef),
    calvinTurnover: clamp01(vcRub / P.vRef),
    isNight: day < 0.03,
    lightFrac, par, ci, ca: Ca, gs, respiration: rd, photorespLoss: loss, vcRubisco: vcRub, vcPepc, jPot: jpot, malate,
  };
}

/* ───────────────────────── Blackman limiting-factor analysis ───────────────────────── */
export type FactorGains = Record<'light' | 'co2' | 'temperature' | 'water', number>;
/** C3/C4: net CO₂ gain. CAM: blend of night-time net uptake and day-time Calvin flux (weight fixed by the BASE light, so base/modified states stay comparable). */
const metric = (d: Detail, type: PlantType, wDay = 0) => (type === 'cam' ? (1 - wDay) * d.netRate + wDay * d.vcRubisco : d.netRate);

/** Relative gain in carbon gain if each factor were "relieved" by a fixed step. The largest gain names the limiting factor. */
export function limitingGains(i: SimInputs): FactorGains {
  const base = evaluate(i);
  const wDay = sstep(0, 0.1, base.lightFrac);
  const m0 = metric(base, i.plantType, wDay);
  const scale = Math.max(3, Math.abs(m0));
  const gain = (m: Mods) => Math.max(0, metric(evaluate(i, m), i.plantType, wDay) - m0) / scale;
  return {
    light: gain({ lightFrac: Math.min(1.5, base.lightFrac * 1.3 + 0.06) }),
    co2: gain({ co2Mul: 1.3 }),
    temperature: Math.max(gain({ tempAdd: 4 }), gain({ tempAdd: -4 })),
    water: gain({ waterAdd: 20 }),
  };
}
export const LIMIT_THRESHOLD = 0.05;
export function pickLimiting(g: FactorGains): LimitingFactor {
  let best: LimitingFactor = 'none', v = LIMIT_THRESHOLD;
  (Object.keys(g) as (keyof FactorGains)[]).forEach((k) => { if (g[k] > v) { v = g[k]; best = k; } });
  return best;
}

export function computeSim(i: SimInputs): SimOutputs {
  const d = evaluate(i);
  return {
    grossRate: d.grossRate, netRate: d.netRate, photorespirationFrac: d.photorespirationFrac, stomatalOpenness: d.stomatalOpenness,
    limiting: pickLimiting(limitingGains(i)), o2Evolution: d.o2Evolution, lightReactionActivity: d.lightReactionActivity,
    calvinTurnover: d.calvinTurnover, isNight: d.isNight,
  };
}

/* ───────────────────────── sweeps for graphs / labs ───────────────────────── */
export type SweepVar = 'light' | 'co2' | 'temp' | 'water' | 'hour';
export const SWEEP_RANGE: Record<SweepVar, [number, number]> = { light: [0, 100], co2: [0, 1500], temp: [5, 50], water: [0, 100], hour: [0, 24] };
export interface SweepPoint { x: number; net: number; gross: number; open: number; photoresp: number }
/** light sweep = % of full sun on the leaf (ignores the clock); other sweeps keep the current inputs. */
export function sweep(i: SimInputs, v: SweepVar, n = 61): SweepPoint[] {
  const [a, b] = SWEEP_RANGE[v];
  const out: SweepPoint[] = [];
  for (let k = 0; k < n; k++) {
    const x = a + ((b - a) * k) / (n - 1);
    let d: Detail;
    if (v === 'light') d = evaluate(i, { lightFrac: x / 100 });
    else if (v === 'co2') d = evaluate({ ...i, co2Ppm: Math.max(x, 20) });
    else if (v === 'temp') d = evaluate({ ...i, tempC: x });
    else if (v === 'water') d = evaluate({ ...i, waterPct: x });
    else d = evaluate({ ...i, hourOfDay: x });
    out.push({ x, net: d.netRate, gross: d.grossRate, open: d.stomatalOpenness, photoresp: d.photorespirationFrac });
  }
  return out;
}

/** Intercellular CO₂ (ppm) at which net assimilation is zero, bright light, stomata not limiting. */
export function compensationPoint(type: PlantType, tempC = 25): number {
  const p = PARAMS[type];
  const fT = tempFactor(p, tempC);
  const ctx: Ctx = { T: tempC, rd: p.rd25 * respFactor(tempC), vcmax: p.vcmax25 * fT, jpot: nrh(0.3 * FULL_SUN, p.jmax25 * fT, p.theta), vpmax: p.vpmax25 * fT, vpr: p.vpr25 * fT };
  const f = type === 'c3' ? (x: number) => leafC3(x, ctx).A : type === 'c4' ? (x: number) => leafC4(x, ctx).A : (x: number) => leafCamNight(x, ctx, 0.1).A;
  let lo = 0, hi = 400;
  for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
  return (lo + hi) / 2;
}
