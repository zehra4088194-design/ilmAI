import { DEG, MU_EARTH, TAU } from "./constants.ts";

export function wrapPi(a: number): number {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Solve Kepler's equation M = E - e sin E for an elliptic orbit (0 <= e < 1). */
export function solveKepler(M: number, e: number): number {
  M = wrapPi(M);
  if (e < 1e-9) return M;
  let E = e < 0.8 ? M : Math.PI * Math.sign(M || 1);
  for (let i = 0; i < 12; i++) {
    const f = E - e * Math.sin(E) - M;
    const d = f / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

export const orbitalPeriod = (a: number, mu = MU_EARTH) => TAU * Math.sqrt((a * a * a) / mu);
export const semiMajorFromPeriod = (T: number, mu = MU_EARTH) =>
  Math.cbrt((mu * T * T) / (TAU * TAU));
export const circularSpeed = (r: number, mu = MU_EARTH) => Math.sqrt(mu / r);
export const visViva = (r: number, a: number, mu = MU_EARTH) => Math.sqrt(mu * (2 / r - 1 / a));
export const escapeSpeed = (r: number, mu = MU_EARTH) => Math.sqrt((2 * mu) / r);

/** "92 min", "23 h 56 min", "27.3 d", "45 s". Used for periods and mission clocks. */
export function formatDuration(sec: number): string {
  if (!isFinite(sec)) return "∞";
  const s = Math.abs(sec);
  if (s < 90) return `${s.toFixed(0)} s`;
  if (s < 5400 * 2) return `${Math.round(s / 60)} min`;
  if (s < 86400 * 2) {
    const h = Math.floor(s / 3600);
    const m = Math.round((s - h * 3600) / 60);
    return m === 60 ? `${h + 1} h 00 min` : `${h} h ${String(m).padStart(2, "0")} min`;
  }
  return `${(s / 86400).toFixed(1)} d`;
}

export function formatKm(km: number): string {
  if (!isFinite(km)) return "∞";
  const a = Math.abs(km);
  if (a >= 1e6) return `${(km / 1e6).toFixed(2)} M km`;
  if (a >= 1000) return `${Math.round(km).toLocaleString("en-US")} km`;
  if (a >= 10) return `${km.toFixed(0)} km`;
  if (a >= 1) return `${km.toFixed(1)} km`;
  return `${(km * 1000).toFixed(0)} m`;
}

// ---------- 2D (in-plane) orbit description, used by the ship ----------

export type Orbit2D = {
  bound: boolean;
  a: number; // semi-major axis (negative if hyperbolic)
  e: number;
  /** Periapsis / apoapsis RADIUS from the focus (km). apoapsis = Infinity when unbound. */
  periapsis: number;
  apoapsis: number;
  period: number; // s (Infinity when unbound)
  argp: number; // direction of periapsis, rad
  energy: number; // specific orbital energy, km^2/s^2
  h: number; // specific angular momentum (+ = counter-clockwise)
  nu: number; // true anomaly, rad
};

export function orbit2D(x: number, y: number, vx: number, vy: number, mu: number): Orbit2D {
  const r = Math.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const h = x * vy - y * vx;
  const rv = x * vx + y * vy;
  const energy = v2 / 2 - mu / r;
  const ex = ((v2 - mu / r) * x - rv * vx) / mu;
  const ey = ((v2 - mu / r) * y - rv * vy) / mu;
  const e = Math.hypot(ex, ey);
  const bound = energy < 0 && e < 1;
  const a = energy === 0 ? Infinity : -mu / (2 * energy);
  const argp = e > 1e-7 ? Math.atan2(ey, ex) : Math.atan2(y, x);
  const periapsis = bound ? a * (1 - e) : (h * h) / (mu * (1 + e));
  const apoapsis = bound ? a * (1 + e) : Infinity;
  const period = bound ? orbitalPeriod(a, mu) : Infinity;
  const nu = wrapPi(Math.atan2(y, x) - argp);
  return { bound, a, e, periapsis, apoapsis, period, argp, energy, h, nu };
}

// ---------- 3D orbit helpers ----------

/** Perifocal axes P (towards periapsis) and Q (90 deg ahead) in ECI for classical elements (radians). */
export function perifocalAxes(inc: number, raan: number, argp: number, out: Float64Array) {
  const cO = Math.cos(raan),
    sO = Math.sin(raan),
    cw = Math.cos(argp),
    sw = Math.sin(argp),
    ci = Math.cos(inc),
    si = Math.sin(inc);
  out[0] = cO * cw - sO * sw * ci;
  out[1] = sO * cw + cO * sw * ci;
  out[2] = sw * si;
  out[3] = -cO * sw - sO * cw * ci;
  out[4] = -sO * sw + cO * cw * ci;
  out[5] = cw * si;
}

/** Inclination (deg) of a sun-synchronous orbit at semi-major axis a (km) and eccentricity e. */
export function sunSyncInclination(a: number, e = 0, mu = MU_EARTH, re = 6378.137, j2 = 1.08263e-3) {
  const n = Math.sqrt(mu / (a * a * a));
  const p = a * (1 - e * e);
  const nodalRate = TAU / (365.2422 * 86400); // rad/s, node must advance eastwards 360 deg/yr
  const c = -nodalRate / (1.5 * n * j2 * (re / p) * (re / p));
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}
