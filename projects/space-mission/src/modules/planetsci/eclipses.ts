// planetsci: eclipse predictor from Meeus, "Astronomical Algorithms" 2nd ed., ch. 49 + 54 (leading terms only).
// Accuracy: eclipse type and date are right; time of greatest eclipse is good to roughly +-10 min (we ignore Delta-T, ~70 s).
const R = Math.PI / 180;
const sin = (d: number) => Math.sin(d * R);
const cos = (d: number) => Math.cos(d * R);

export type EclipseKind = "total solar" | "annular solar" | "hybrid solar" | "partial solar" | "total lunar" | "partial lunar" | "penumbral lunar";
export type Eclipse = { kind: EclipseKind; solar: boolean; jd: number; date: Date; gamma: number; magnitude: number; nodeDistDeg: number; k: number };

export const jdToDate = (jd: number) => new Date((jd - 2440587.5) * 86400000);
export const dateToJd = (d: Date) => d.getTime() / 86400000 + 2440587.5;

/** Evaluate lunation k (integer = new moon, +0.5 = full moon). Returns null when no eclipse is possible. */
export function evaluate(k: number): Eclipse | null {
  const T = k / 1236.85;
  const solar = Number.isInteger(k);
  const E = 1 - 0.002516 * T - 0.0000074 * T * T;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T * T) % 360;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T * T) % 360;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T * T) % 360;
  const Om = (124.7746 - 1.56375588 * k + 0.0020672 * T * T) % 360;
  const nodeDist = Math.abs(((F + 90) % 180) - 90); // degrees from nearest node (argument of latitude)
  if (Math.abs(sin(F)) > 0.36) return null;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T;
  if (!solar) jde += 0; // k already includes the .5
  const sgn = solar ? 1 : 1;
  const F1 = F - 0.02665 * sin(Om);
  const dt =
    sgn * (solar
      ? -0.4075 * sin(Mp) + 0.1721 * E * sin(M) + 0.0161 * sin(2 * Mp) - 0.0097 * sin(2 * F1) + 0.0073 * E * sin(Mp - M) - 0.005 * E * sin(Mp + M) - 0.0023 * sin(Mp - 2 * F1) + 0.0021 * E * sin(2 * M)
      : -0.4065 * sin(Mp) + 0.1727 * E * sin(M) + 0.0161 * sin(2 * Mp) - 0.0097 * sin(2 * F1) + 0.0073 * E * sin(Mp - M) - 0.005 * E * sin(Mp + M) - 0.0023 * sin(Mp - 2 * F1) + 0.0021 * E * sin(2 * M));
  const P = 0.207 * E * sin(M) + 0.0024 * E * sin(2 * M) - 0.0392 * sin(Mp) + 0.0116 * sin(2 * Mp) - 0.0073 * E * sin(Mp + M) + 0.0067 * E * sin(Mp - M) + 0.0118 * sin(2 * F1);
  const Q = 5.2207 - 0.0048 * E * cos(M) + 0.002 * E * cos(2 * M) - 0.3299 * cos(Mp) - 0.006 * E * cos(Mp + M) + 0.0041 * E * cos(Mp - M);
  const W = Math.abs(cos(F1));
  const gamma = (P * cos(F1) + Q * sin(F1)) * (1 - 0.0048 * W);
  const u = 0.0059 + 0.0046 * E * cos(M) - 0.0182 * cos(Mp) + 0.0004 * cos(2 * Mp) - 0.0005 * cos(M + Mp);
  const jd = jde + dt;
  const g = Math.abs(gamma);
  if (solar) {
    if (g > 1.5433 + u) return null;
    let kind: EclipseKind;
    let mag: number;
    if (g < 0.9972) {
      if (u < 0) kind = "total solar";
      else if (u > 0.0047) kind = "annular solar";
      else {
        const w = 0.00464 * Math.sqrt(1 - gamma * gamma);
        kind = u < w ? "hybrid solar" : "annular solar";
      }
      mag = u < 0 ? 1 + Math.abs(u) * 4 : 1 - u * 4; // schematic only
    } else if (g < 0.9972 + Math.abs(u)) {
      kind = u < 0 ? "total solar" : "annular solar";
      mag = 1;
    } else {
      kind = "partial solar";
      mag = (1.5433 + u - g) / (0.5461 + 2 * u);
    }
    return { kind, solar, jd, date: jdToDate(jd), gamma, magnitude: mag, nodeDistDeg: nodeDist, k };
  }
  const pen = (1.5573 + u - g) / 0.545;
  const umb = (1.0128 - u - g) / 0.545;
  if (pen <= 0) return null;
  const kind: EclipseKind = umb >= 1 ? "total lunar" : umb > 0 ? "partial lunar" : "penumbral lunar";
  return { kind, solar, jd, date: jdToDate(jd), gamma, magnitude: umb > 0 ? umb : pen, nodeDistDeg: nodeDist, k };
}

/** Lunation index for the first new moon on/after a date. */
export function kAtOrAfter(d: Date) {
  const years = (dateToJd(d) - 2451545) / 365.25;
  let k = Math.floor(years * 12.3685) - 2;
  while (2451550.09766 + 29.530588861 * k < dateToJd(d)) k++;
  return k;
}
/** Next `n` eclipses (solar and lunar) on/after a date, chronological. */
export function nextEclipses(from: Date, n = 8, only?: "solar" | "lunar" | EclipseKind): Eclipse[] {
  const out: Eclipse[] = [];
  const jd0 = dateToJd(from);
  let k = kAtOrAfter(from) - 1;
  for (let guard = 0; out.length < n && guard < 6000; guard++, k += 0.5) {
    const e = evaluate(k);
    if (!e || e.jd < jd0) continue;
    if (only === "solar" && !e.solar) continue;
    if (only === "lunar" && e.solar) continue;
    if (only && only !== "solar" && only !== "lunar" && e.kind !== only) continue;
    out.push(e);
  }
  return out;
}
export const SAROS_DAYS = 6585.3211; // 223 synodic months
/** Date of the next/previous member of the same saros series (ground track shifts ~120 degrees west per step). */
export const sarosNext = (e: Eclipse, steps = 1) => jdToDate(e.jd + SAROS_DAYS * steps);
/** The first N new moons after a date with how far the Moon is from the orbital node at each. */
export function lunations(from: Date, n: number) {
  const out: { k: number; date: Date; nodeDistDeg: number; eclipse: Eclipse | null }[] = [];
  let k = kAtOrAfter(from);
  for (let i = 0; i < n; i++, k++) {
    const F = (160.7108 + 390.67050284 * k) % 360;
    out.push({ k, date: jdToDate(2451550.09766 + 29.530588861 * k), nodeDistDeg: Math.abs(((F + 90) % 180) - 90), eclipse: evaluate(k) });
  }
  return out;
}
