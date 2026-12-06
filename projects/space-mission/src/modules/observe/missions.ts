import {
  binaryMasses, binaryTotalMass, cepheidAbsMag, distanceFromModulus, gaussian, mulberry32, semiMajorAU,
  transitDepth, transitDurationHours, transitFlux, R_SUN, R_JUP, R_EARTH,
} from "./physics.ts";
import { CLASS_ORDER, CLASS_TEMPS } from "./spectra.ts";

export type MissionId = "identify" | "cepheid" | "transit" | "binary";
export const MISSIONS: { id: MissionId; title: string; brief: string }[] = [
  { id: "identify", title: "Identify the star", brief: "Read the absorption lines and colour to name the spectral class." },
  { id: "cepheid", title: "Measure a Cepheid", brief: "Use the period-luminosity law and the apparent brightness to find the distance." },
  { id: "transit", title: "Detect a transit", brief: "Fit the dip in a noisy light curve to get the planet's size and orbit." },
  { id: "binary", title: "Weigh a star", brief: "Kepler's third law on a visual binary gives its total mass." },
];

// ---- identify ----
export type IdentifyCase = { cls: string; T: number };
export function makeIdentify(seed: number): IdentifyCase {
  const r = mulberry32(seed);
  const cls = CLASS_ORDER[Math.floor(r() * CLASS_ORDER.length)];
  const T = CLASS_TEMPS[cls] * (0.9 + 0.2 * r());
  return { cls, T };
}

// ---- cepheid ----
export type CepheidCase = { period: number; m: number; trueDistPc: number; Mabs: number };
export function makeCepheid(seed: number): CepheidCase {
  const r = mulberry32(seed);
  const period = 3 + 47 * r() ** 1.5; // days
  const Mabs = cepheidAbsMag(period);
  const logd = 3.2 + 2.8 * r(); // 1.6 kpc to 1 Mpc
  const trueDistPc = 10 ** logd;
  const m = Mabs + 5 * Math.log10(trueDistPc / 10);
  return { period, m: Math.round(m * 100) / 100, trueDistPc: distanceFromModulus(Math.round(m * 100) / 100, Mabs), Mabs };
}
/** Accept within 15% (the Leavitt law scatter alone is ~15%). */
export const checkDistance = (guess: number, truth: number, tol = 0.15) => Math.abs(guess - truth) / truth <= tol;

// ---- transit ----
export type TransitCase = {
  period: number; // days
  t0: number; // days
  rpOverRs: number;
  rs: number; // R_sun
  ms: number; // M_sun
  noise: number;
  t: Float32Array; // days
  flux: Float32Array;
  T14: number; // days
};
export function makeTransit(seed: number, n = 360): TransitCase {
  const r = mulberry32(seed);
  const ms = 0.7 + 0.6 * r();
  const rs = ms ** 0.8;
  const period = 2 + 6 * r();
  const rpEarth = 0 + (4 + 7 * r()); // 4 to 11 R_earth
  const rpOverRs = (rpEarth * R_EARTH) / (rs * R_SUN);
  const a = semiMajorAU(ms, period);
  const T14 = transitDurationHours(period, rs, a, rpOverRs) / 24;
  const t0 = period * (0.2 + 0.5 * r());
  const span = period * 3.2;
  const noise = 0.0006 + 0.0006 * r();
  const t = new Float32Array(n);
  const flux = new Float32Array(n);
  const depth = transitDepth(rpOverRs, 1);
  for (let i = 0; i < n; i++) {
    t[i] = (span * i) / (n - 1);
    flux[i] = transitFlux(t[i], t0, period, T14, depth, rpOverRs) + noise * gaussian(r);
  }
  return { period, t0, rpOverRs, rs, ms, noise, t, flux, T14 };
}
export function checkTransit(guessPeriod: number, guessRpEarth: number, c: TransitCase) {
  const truthRp = (c.rpOverRs * c.rs * R_SUN) / R_EARTH;
  const okP = Math.abs(guessPeriod - c.period) / c.period < 0.04;
  const okR = Math.abs(guessRpEarth - truthRp) / truthRp < 0.15;
  return { okP, okR, truthRp, ok: okP && okR };
}
export const planetRadiusEarth = (depth: number, rsSun: number) => (Math.sqrt(depth) * rsSun * R_SUN) / R_EARTH;
export const planetRadiusJup = (depth: number, rsSun: number) => (Math.sqrt(depth) * rsSun * R_SUN) / R_JUP;

// ---- binary ----
export type BinaryCase = { a: number; parallax: number; period: number; a1: number; a2: number; total: number; m1: number; m2: number; phase: number; ecc: number };
export function makeBinary(seed: number): BinaryCase {
  const r = mulberry32(seed);
  const m1 = 0.8 + 1.4 * r();
  const m2 = 0.4 + 0.8 * r();
  const total = m1 + m2;
  const parallax = 0.05 + 0.3 * r(); // arcsec
  const aAU = 6 + 22 * r();
  const period = Math.sqrt(aAU ** 3 / total);
  const a = aAU * parallax; // arcsec
  const a1 = (a * m2) / total;
  const a2 = (a * m1) / total;
  return { a: round(a, 3), parallax: round(parallax, 3), period: round(period, 1), a1: round(a1, 3), a2: round(a2, 3), total, m1, m2, phase: r() * Math.PI * 2, ecc: 0.2 * r() };
}
const round = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
export function binaryAnswer(c: BinaryCase) {
  const total = binaryTotalMass(c.a, c.parallax, c.period);
  const [m1, m2] = binaryMasses(total, c.a1, c.a2);
  return { total, m1, m2 };
}

/** Accept only known, explicitly completed missions from browser storage. */
export function readMissionProgress(raw: string | null): Record<string, boolean> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const stored = value as Record<string, unknown>;
    return Object.fromEntries(MISSIONS.filter((m) => stored[m.id] === true).map((m) => [m.id, true]));
  } catch { return {}; }
}
