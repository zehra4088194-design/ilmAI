import { A_MOON, DEG, OBLIQUITY, TAU } from "./constants.ts";

/** Julian date from a JS timestamp (ms since 1970, UTC). */
export const julianDate = (ms: number) => ms / 86400000 + 2440587.5;

/** Greenwich mean sidereal time, radians (low precision, fine for visuals). */
export function gmst(jd: number): number {
  const d = jd - 2451545.0;
  const deg = (280.46061837 + 360.98564736629 * d) % 360;
  return (deg < 0 ? deg + 360 : deg) * DEG;
}

/** Unit vector Earth -> Sun in the equatorial inertial frame (Astronomical Almanac low-precision formula). */
export function sunDirection(jd: number, out: Float64Array | number[]) {
  const n = jd - 2451545.0;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * DEG;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  out[0] = Math.cos(lam);
  out[1] = Math.sin(lam) * Math.cos(OBLIQUITY);
  out[2] = Math.sin(lam) * Math.sin(OBLIQUITY);
}

/**
 * Geocentric Moon position in the equatorial inertial frame, km (Astronomical Almanac low-precision series,
 * ~0.3 deg / ~1000 km accuracy: more than enough to show real phase and distance).
 */
export function moonPosition(jd: number, out: Float64Array | number[]) {
  const d = jd - 2451545.0;
  const L = 218.316 + 13.176396 * d;
  const M = (134.963 + 13.064993 * d) * DEG;
  const F = (93.272 + 13.22935 * d) * DEG;
  const lon = (L + 6.289 * Math.sin(M)) * DEG;
  const lat = 5.128 * Math.sin(F) * DEG;
  const dist = 385001 - 20905 * Math.cos(M);
  const cl = Math.cos(lat);
  const xe = dist * cl * Math.cos(lon);
  const ye = dist * cl * Math.sin(lon);
  const ze = dist * Math.sin(lat);
  const ce = Math.cos(OBLIQUITY),
    se = Math.sin(OBLIQUITY);
  out[0] = xe;
  out[1] = ye * ce - ze * se;
  out[2] = ye * se + ze * ce;
}

/** Moon phase fraction illuminated (0 new .. 1 full) from Sun and Moon directions. */
export function moonIllumination(sun: ArrayLike<number>, moon: ArrayLike<number>): number {
  const m = Math.hypot(moon[0], moon[1], moon[2]) || 1;
  const cosElong = (sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2]) / m;
  return (1 - cosElong) / 2;
}

export { A_MOON, TAU };

// ---------- Lagrange points of a two-body system ----------

/**
 * Distances of the collinear Lagrange points from the secondary, as a fraction of the separation,
 * for mass ratio mu = m2/(m1+m2). Solved by bisection on the effective-potential gradient.
 */
export function collinearLagrange(mu: number) {
  // Work in the barycentric frame, separation = 1, x measured from the primary towards the secondary.
  const g = (x: number) => {
    const r1 = x + mu; // from primary at -mu
    const r2 = x - 1 + mu; // from secondary at 1-mu
    return x - ((1 - mu) * r1) / Math.abs(r1) ** 3 - (mu * r2) / Math.abs(r2) ** 3;
  };
  const solve = (lo: number, hi: number) => {
    let a = lo,
      b = hi;
    for (let i = 0; i < 200; i++) {
      const m = (a + b) / 2;
      if (g(a) * g(m) <= 0) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };
  const eps = 1e-9;
  const xL1 = solve(-mu + eps + 0.0001, 1 - mu - eps);
  const xL2 = solve(1 - mu + eps, 2);
  const xL3 = solve(-2, -mu - eps);
  // Convert to distances from the primary (separation 1) for L1/L2/L3 along the Earth->Moon axis.
  return {
    L1: xL1 + mu, // distance from primary toward secondary
    L2: xL2 + mu,
    L3: xL3 + mu, // negative: opposite side of the primary
  };
}
