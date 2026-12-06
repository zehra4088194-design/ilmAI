/**
 * Relativity Lab — closed-form physics (SI units unless noted). Pure functions, unit-tested in physics.test.ts.
 * Values: CODATA 2018 / IAU 2015 nominal. No DOM, no randomness.
 */
export const C = 299_792_458; // m/s
export const G = 6.6743e-11; // m^3 kg^-1 s^-2
export const GM_SUN = 1.32712440018e20; // m^3/s^2 (IAU nominal, far better known than G alone)
export const M_SUN = GM_SUN / G; // kg (~1.989e30)
export const R_SUN = 6.957e8; // m (IAU nominal)
export const AU = 1.495978707e11; // m
export const YEAR = 365.25 * 86400; // s (Julian year)
export const LY = C * YEAR; // m
export const ARCSEC = Math.PI / (180 * 3600); // rad

// ---------------------------------------------------------------- Special relativity
/** Lorentz factor for beta = v/c (0 <= beta < 1). */
export const lorentzGamma = (beta: number): number => 1 / Math.sqrt(1 - beta * beta);
/** Inverse of lorentzGamma. */
export const betaFromGamma = (gamma: number): number => Math.sqrt(1 - 1 / (gamma * gamma));
/** Rapidity (additive under collinear boosts). */
export const rapidity = (beta: number): number => Math.atanh(beta);
/** Relativistic velocity addition (collinear), all in units of c. */
export const addVelocities = (u: number, v: number): number => (u + v) / (1 + u * v);
/** Coordinate time elapsed for a moving clock that ticks proper time tau. */
export const dilatedTime = (tau: number, beta: number): number => tau * lorentzGamma(beta);
/** Length of an object of rest length L0 as measured along the motion. */
export const contractedLength = (L0: number, beta: number): number => L0 / lorentzGamma(beta);
/** Longitudinal Doppler factor f_obs/f_src for source receding (beta>0) or approaching (beta<0). */
export const dopplerFactor = (beta: number): number => Math.sqrt((1 - beta) / (1 + beta));

export type Twin = { earthYears: number; travelerYears: number; gamma: number; difference: number };
/**
 * Twin paradox with instantaneous turnaround: round trip to a star `distLy` light-years away
 * (in Earth's frame) at constant speed beta*c. Earth ages 2d/beta; the traveller ages that / gamma.
 */
export function twinParadox(distLy: number, beta: number): Twin {
  const gamma = lorentzGamma(beta);
  const earthYears = (2 * distLy) / beta;
  const travelerYears = earthYears / gamma;
  return { earthYears, travelerYears, gamma, difference: earthYears - travelerYears };
}
/**
 * Constant proper acceleration (a, in g) accelerating for half the distance and decelerating for the other half,
 * one way, distance d light-years: returns proper time and Earth time in years and peak gamma.
 * tau = 2 (c/a) acosh(1 + a d / (2 c^2)); t = 2 (c/a) sinh(tau a / (2c)).
 */
export function acceleratedTrip(distLy: number, accelG = 1) {
  const G0 = 9.80665;
  const a = accelG * G0;
  const d = distLy * LY;
  const x = 1 + (a * d) / (2 * C * C);
  const tau = (2 * C / a) * Math.acosh(x);
  const t = (2 * C / a) * Math.sinh((a * tau) / (2 * C));
  return { properYears: tau / YEAR, earthYears: t / YEAR, peakGamma: x };
}
/** Minkowski interval s^2 = (c dt)^2 - dx^2 (units of c=1 here). >0 timelike, <0 spacelike, 0 lightlike. */
export const interval2 = (dt: number, dx: number): number => dt * dt - dx * dx;
/** Lorentz transform of event (t, x) (c=1) into a frame moving at +beta. */
export function boost(t: number, x: number, beta: number): { t: number; x: number } {
  const g = lorentzGamma(beta);
  return { t: g * (t - beta * x), x: g * (x - beta * t) };
}

// ---------------------------------------------------------------- Schwarzschild geometry
/** Schwarzschild radius r_s = 2GM/c^2 [m] from mass in kg. */
export const schwarzschildRadius = (massKg: number): number => (2 * G * massKg) / (C * C);
export const photonSphereRadius = (rs: number): number => 1.5 * rs;
/** Innermost stable circular orbit of a non-spinning hole. */
export const iscoRadius = (rs: number): number => 3 * rs;
/** Critical impact parameter (apparent shadow radius at infinity) = 3*sqrt(3)/2 r_s. */
export const shadowRadius = (rs: number): number => (3 * Math.sqrt(3) * rs) / 2;
/** Mean density inside the horizon [kg/m^3]. */
export const meanDensity = (massKg: number): number => massKg / ((4 / 3) * Math.PI * Math.pow(schwarzschildRadius(massKg), 3));
/** dtau/dt of a static clock at radius r relative to a clock at infinity. 0 at the horizon. */
export const staticClockRate = (rs: number, r: number): number => (r <= rs ? 0 : Math.sqrt(1 - rs / r));
/** dtau/dt of a clock on a circular geodesic orbit at r (valid r > 1.5 rs). */
export const orbitingClockRate = (rs: number, r: number): number => (r <= 1.5 * rs ? 0 : Math.sqrt(1 - (1.5 * rs) / r));
/** Gravitational redshift z of light emitted at r (static emitter) and received at infinity. */
export const gravRedshift = (rs: number, r: number): number => (r <= rs ? Infinity : 1 / Math.sqrt(1 - rs / r) - 1);
/** Weak-field fractional clock slow-down GM/(r c^2). */
export const weakFieldShift = (gm: number, r: number): number => gm / (r * C * C);
/** Speed of a circular orbit as measured by a local static observer (units of c): sqrt(rs / (2 (r - rs))). */
export const localCircularBeta = (rs: number, r: number): number => Math.sqrt(rs / (2 * (r - rs)));
/** Circular-orbit speed in the lab's post-Newtonian force law: v^2 = (mu/r) / (1 - 1.5 rs/r). Needs r > 1.5 rs. */
export function circularSpeedGR(mu: number, rs: number, r: number): number {
  const d = 1 - (1.5 * rs) / r;
  return d <= 0 ? Infinity : Math.sqrt(mu / r / d);
}
/** Free-fall proper time from rest at r0 down to the horizon (Schwarzschild): tau = (pi/2) sqrt(r0^3/(2GM)) *... exact for r0 -> horizon via cycloid. */
export function freeFallProperTime(rs: number, r0: number, c = C): number {
  // cycloid: r = (r0/2)(1+cos eta), tau = (1/2) sqrt(r0^3/(2GM)) (eta + sin eta); 2GM = rs c^2.
  const k = 0.5 * Math.sqrt((r0 * r0 * r0) / (rs * c * c));
  const cosEta = (2 * rs) / r0 - 1; // r = rs
  const eta = Math.acos(Math.max(-1, Math.min(1, cosEta)));
  return k * (eta + Math.sin(eta));
}

// ---------------------------------------------------------------- Orbits / precession / light
/** Perihelion advance per orbit [rad] = 6 pi G M / (c^2 a (1-e^2)). gm = GM [m^3/s^2], a [m]. */
export const perihelionShiftPerOrbit = (gm: number, a: number, e: number): number => (6 * Math.PI * gm) / (C * C * a * (1 - e * e));
/** Orbital period [s] (Kepler). */
export const keplerPeriod = (gm: number, a: number): number => 2 * Math.PI * Math.sqrt((a * a * a) / gm);
/** Perihelion advance per Julian century [arcsec]. */
export function perihelionPerCentury(gm: number, a: number, e: number): number {
  const orbits = (100 * YEAR) / keplerPeriod(gm, a);
  return (perihelionShiftPerOrbit(gm, a, e) * orbits) / ARCSEC;
}
export const MERCURY = { a: 5.7909050e10, e: 0.20563593, periodDays: 87.9691 };
/** Light deflection angle [rad] for impact parameter b [m]: 4GM/(c^2 b). */
export const lightDeflection = (gm: number, b: number): number => (4 * gm) / (C * C * b);
/** Einstein angle [rad] for lens GM, lens distance Dl, source distance Ds (all metres). */
export const einsteinAngle = (gm: number, Dl: number, Ds: number): number => Math.sqrt(((4 * gm) / (C * C)) * ((Ds - Dl) / (Dl * Ds)));
/** Point-lens images. u = beta/theta_E. Returns image positions x = theta/theta_E and signed magnifications. */
export function lensImages(u: number) {
  const s = Math.sqrt(u * u + 4);
  const xp = (u + s) / 2;
  const xm = (u - s) / 2; // negative side
  const mag = (x: number) => 1 / (1 - 1 / Math.pow(x, 4));
  return { xp, xm, mup: mag(xp), mum: mag(xm), total: Math.abs(mag(xp)) + Math.abs(mag(xm)) };
}
/** Shapiro delay (extra one-way light time, s) for a path grazing impact parameter b between r1 and r2 (r >> b ok). */
export const shapiroDelay = (gm: number, r1: number, r2: number, b: number): number =>
  ((2 * gm) / (C * C * C)) * Math.log((4 * r1 * r2) / (b * b));

// ---------------------------------------------------------------- Tidal forces
/** Tidal acceleration difference [m/s^2] across length L at radius r (radial stretch). */
export const tidalStretch = (massKg: number, r: number, L: number): number => (2 * G * massKg * L) / (r * r * r);
/** Same at the horizon of a mass M: c^6 L / (4 G^2 M^2). */
export const tidalAtHorizon = (massKg: number, L: number): number => (Math.pow(C, 6) * L) / (4 * G * G * massKg * massKg);
/** Radius at which the head-to-foot stretch across L equals `limit` m/s^2. */
export const radiusForTidal = (massKg: number, L: number, limit: number): number => Math.cbrt((2 * G * massKg * L) / limit);

// ---------------------------------------------------------------- Kerr (spin a* = J c / (G M^2), -1..1), lengths in GM/c^2
export const kerrHorizon = (a: number): number => 1 + Math.sqrt(1 - a * a);
export const kerrErgosphereEq = (): number => 2;
/** ISCO radius (units GM/c^2); prograde=true for orbits co-rotating with the hole. Bardeen-Press-Teukolsky 1972. */
export function kerrIsco(a: number, prograde = true): number {
  const z1 = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a));
  const z2 = Math.sqrt(3 * a * a + z1 * z1);
  return 3 + z2 + (prograde ? -1 : 1) * Math.sqrt((3 - z1) * (3 + z1 + 2 * z2));
}
/** Frame-dragging angular velocity of zero-angular-momentum observers in the equatorial plane, units c^3/(GM). */
export const zamoOmega = (a: number, r: number): number => (2 * a) / (r * r * r + a * a * r + 2 * a * a);
/** Weak-field Lense–Thirring: 2 G J / (c^2 r^3) [rad/s]. */
export const lenseThirring = (J: number, r: number): number => (2 * G * J) / (C * C * r * r * r);

// ---------------------------------------------------------------- Gravitational waves
export const chirpMass = (m1: number, m2: number): number => Math.pow(m1 * m2, 3 / 5) / Math.pow(m1 + m2, 1 / 5);
/** Strain amplitude of a circular binary: 4/d (G Mc/c^2)^(5/3) (pi f/c)^(2/3); f = GW frequency [Hz]. */
export const gwStrain = (chirpKg: number, fHz: number, distM: number): number =>
  (4 / distM) * Math.pow((G * chirpKg) / (C * C), 5 / 3) * Math.pow((Math.PI * fHz) / C, 2 / 3);
/** Time to coalescence [s] from GW frequency f [Hz]. */
export const timeToCoalescence = (chirpKg: number, fHz: number): number =>
  (5 / 256) * Math.pow(Math.PI * fHz, -8 / 3) * Math.pow((G * chirpKg) / (C * C * C), -5 / 3);
/** GW frequency at the (Schwarzschild) ISCO of total mass M: c^3 / (6^1.5 pi G M). */
export const gwFreqAtIsco = (totalKg: number): number => (C * C * C) / (Math.pow(6, 1.5) * Math.PI * G * totalKg);
/** Peters (1964) coalescence time of a circular binary with separation a [m]. */
export const petersLifetime = (a: number, m1: number, m2: number): number =>
  ((5 / 256) * Math.pow(C, 5) * Math.pow(a, 4)) / (Math.pow(G, 3) * m1 * m2 * (m1 + m2));
/** Orbital separation after time t (analytic, circular): a0 (1 - t/T)^(1/4). */
export const petersSeparation = (a0: number, t: number, T: number): number => a0 * Math.pow(Math.max(0, 1 - t / T), 0.25);
/** Approx. radiated energy fraction for a non-spinning equal-mass merger (numerical relativity: ~4.8%). */
export const MERGER_RADIATED_FRACTION = 0.048;
/** Schwarzschild l=2,n=0 quasi-normal mode: omega * GM/c^3 = 0.3737 - 0.0890 i. Returns {fHz, tauSec}. */
export function ringdown(massKg: number) {
  const t = (G * massKg) / (C * C * C);
  return { fHz: 0.3737 / (2 * Math.PI * t), tauSec: t / 0.089 };
}

// ---------------------------------------------------------------- Light-travel time & formatting
export const lightTime = (distM: number): number => distM / C;
/** Accumulate proper time at the speed during this interval, preserving past readings. */
export function advanceClocks(clocks: { earth: number; ship: number }, elapsed: number, beta: number) {
  const dt = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
  return { earth: clocks.earth + dt, ship: clocks.ship + dt / lorentzGamma(beta) };
}
/** Voyager 1 passed exactly one light-day (25.902e9 km) on 2026-11-18 10:16:07 UTC (NASA/JPL); recedes ~16.9 km/s. Approximate after that. */
export const VOYAGER1_REF = { epochMs: Date.UTC(2026, 10, 18, 10, 16, 7), distM: 25.902e9 * 1000, speed: 16.9e3 };
export function voyager1DistanceM(nowMs: number): number {
  return VOYAGER1_REF.distM + (VOYAGER1_REF.speed * (nowMs - VOYAGER1_REF.epochMs)) / 1000;
}
export function fmtDuration(s: number): string {
  if (!isFinite(s)) return "∞";
  const a = Math.abs(s);
  if (a < 1e-3) return `${(s * 1e6).toFixed(1)} µs`;
  if (a < 1) return `${(s * 1e3).toFixed(1)} ms`;
  if (a < 120) return `${s.toFixed(2)} s`;
  if (a < 7200) return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
  if (a < 172800) return `${(s / 3600).toFixed(2)} h`;
  if (a < 2 * YEAR) return `${(s / 86400).toFixed(2)} days`;
  return `${(s / YEAR).toFixed(2)} yr`;
}
export function fmtSci(x: number, digits = 3): string {
  if (x === 0) return "0";
  if (!isFinite(x)) return "∞";
  const e = Math.floor(Math.log10(Math.abs(x)));
  if (e > -3 && e < 5) return String(+x.toPrecision(digits));
  return `${(x / Math.pow(10, e)).toFixed(digits - 1)}×10^${e}`;
}
