// Launch physics: pure functions, SI units (m, s, kg, N, rad unless a name says Deg / Km).
// Every formula here is unit-tested in launch.test.ts. No imports, no DOM, no allocations in hot paths
// except where a function returns a small result object (those are called outside the 60 fps inner loop).

export const G0 = 9.80665; // standard gravity, m/s^2
export const MU_EARTH = 3.986004418e14; // GM, m^3/s^2
export const R_EARTH = 6371000; // mean radius, m (surface used by the sim)
export const R_EQ = 6378137; // equatorial radius, m
export const OMEGA_EARTH = 7.2921159e-5; // sidereal rotation rate, rad/s
export const SIDEREAL_DAY = 86164.0905; // s
export const J2 = 1.08263e-3;
export const RHO0 = 1.225; // sea-level density, kg/m^3
export const P0 = 101325; // sea-level pressure, Pa
export const DEG = Math.PI / 180;

/* ------------------------------ rocket engine ------------------------------ */

/** Effective exhaust velocity ve = Isp * g0 (m/s). */
export const exhaustVelocity = (isp: number) => isp * G0;
/** Mass flow rate mdot = F / (Isp * g0) (kg/s). */
export const massFlow = (thrust: number, isp: number) => thrust / (isp * G0);
/** Thrust F = mdot * ve (+ pressure term folded into Isp). */
export const thrustFromFlow = (mdot: number, isp: number) => mdot * isp * G0;
/** Isp interpolates with ambient pressure between sea-level and vacuum values. */
export function ispAtPressure(ispVac: number, ispSL: number, pressure: number) {
  const f = Math.min(1, Math.max(0, pressure / P0));
  return ispVac + (ispSL - ispVac) * f;
}
/** Tsiolkovsky rocket equation: dv = Isp * g0 * ln(m0 / mf). */
export const tsiolkovsky = (isp: number, m0: number, mf: number) => (mf > 0 && m0 > mf ? isp * G0 * Math.log(m0 / mf) : 0);
/** Mass ratio m0/mf needed for a given dv. */
export const massRatioForDv = (dv: number, isp: number) => Math.exp(dv / (isp * G0));
/** Propellant mass fraction of the whole stage = 1 - 1/MR. */
export const propellantFraction = (massRatio: number) => 1 - 1 / massRatio;
/** Thrust-to-weight ratio against local gravity (default 1 g0). */
export const twr = (thrust: number, mass: number, g = G0) => thrust / (mass * g);
/** Proper acceleration felt by occupants, in g0: (thrust - drag) / m / g0. */
export const gLoad = (thrust: number, drag: number, mass: number) => (thrust - drag) / mass / G0;

export type StageDv = { isp: number; m0: number; mf: number };
/** Sum of per-stage Tsiolkovsky delta-v: why staging works (each stage drops its dead mass). */
export const stagedDeltaV = (stages: StageDv[]) => stages.reduce((s, st) => s + tsiolkovsky(st.isp, st.m0, st.mf), 0);

/** Burn time of a constant-thrust burn consuming propellant mp. */
export const burnTime = (propMass: number, thrust: number, isp: number) => propMass / massFlow(thrust, isp);

/* -------------------------------- gravity / orbit -------------------------------- */

export const gravityAt = (altM: number) => MU_EARTH / ((R_EARTH + altM) * (R_EARTH + altM));
export const circularVelocity = (r: number) => Math.sqrt(MU_EARTH / r);
export const escapeVelocity = (r: number) => Math.sqrt((2 * MU_EARTH) / r);
export const orbitalPeriod = (a: number) => 2 * Math.PI * Math.sqrt((a * a * a) / MU_EARTH);
/** Vis-viva: v = sqrt(mu (2/r - 1/a)). */
export const visViva = (r: number, a: number) => Math.sqrt(Math.max(0, MU_EARTH * (2 / r - 1 / a)));

export type OrbitElements = {
  bound: boolean;
  a: number; // semi-major axis, m (Infinity if unbound)
  e: number;
  rp: number; // perigee radius, m
  ra: number; // apogee radius, m (Infinity if unbound)
  perigeeKm: number; // altitude above R_EARTH
  apogeeKm: number;
  period: number; // s
  energy: number; // specific orbital energy, J/kg
};

/** Orbit from planar inertial polar state: radius r, radial speed vr, tangential speed vt. */
export function orbitFromState(r: number, vr: number, vt: number): OrbitElements {
  const v2 = vr * vr + vt * vt;
  const energy = v2 / 2 - MU_EARTH / r;
  const h = r * vt;
  const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (MU_EARTH * MU_EARTH)));
  if (energy >= 0) {
    const p = (h * h) / MU_EARTH;
    const rp = p / (1 + e);
    return { bound: false, a: Infinity, e, rp, ra: Infinity, perigeeKm: (rp - R_EARTH) / 1000, apogeeKm: Infinity, period: Infinity, energy };
  }
  const a = -MU_EARTH / (2 * energy);
  const rp = a * (1 - e);
  const ra = a * (1 + e);
  return { bound: true, a, e, rp, ra, perigeeKm: (rp - R_EARTH) / 1000, apogeeKm: (ra - R_EARTH) / 1000, period: orbitalPeriod(a), energy };
}

/** Delta-v for the Hohmann-style circularisation at apogee radius ra from an orbit with perigee rp. */
export function circularisationDv(rp: number, ra: number) {
  const a = (rp + ra) / 2;
  return circularVelocity(ra) - visViva(ra, a);
}
/** Hohmann transfer between two circular orbits: dv1 + dv2 (m/s). */
export function hohmann(r1: number, r2: number) {
  const a = (r1 + r2) / 2;
  const dv1 = Math.abs(visViva(r1, a) - circularVelocity(r1));
  const dv2 = Math.abs(circularVelocity(r2) - visViva(r2, a));
  return { dv1, dv2, total: dv1 + dv2, time: Math.PI * Math.sqrt((a * a * a) / MU_EARTH) };
}
/** Plane change dv = 2 v sin(di / 2). */
export const planeChangeDv = (v: number, dIncDeg: number) => 2 * v * Math.sin((dIncDeg * DEG) / 2);

/* ----------------------------- Earth rotation / azimuth ----------------------------- */

/** Surface speed of the launch site due to Earth's rotation (m/s). 465.1 m/s at the equator. */
export const rotationSpeed = (latDeg: number) => OMEGA_EARTH * R_EQ * Math.cos(latDeg * DEG);
/** Free velocity gained along the launch azimuth (due east = 90 deg gets all of it). */
export const rotationBonus = (latDeg: number, azDeg: number) => rotationSpeed(latDeg) * Math.sin(azDeg * DEG);
/** Inclination reached by launching at azimuth az from latitude lat: cos i = cos(lat) sin(az). */
export const inclinationFromAzimuth = (latDeg: number, azDeg: number) => Math.acos(Math.cos(latDeg * DEG) * Math.sin(azDeg * DEG)) / DEG;
/** Inertial azimuth for inclination i from latitude lat: sin(az) = cos(i) / cos(lat). NaN if i < |lat|. */
export function inertialAzimuth(incDeg: number, latDeg: number) {
  const s = Math.cos(incDeg * DEG) / Math.cos(latDeg * DEG);
  if (Math.abs(s) > 1) return NaN;
  return Math.asin(s) / DEG; // northeast-going (ascending) solution, 0..90
}
/** Azimuth to fly, corrected for the launch site's own rotation velocity (rotating-Earth azimuth). */
export function rotatingAzimuth(incDeg: number, latDeg: number, vOrbit: number) {
  const azI = inertialAzimuth(incDeg, latDeg) * DEG;
  if (Number.isNaN(azI)) return NaN;
  const vx = vOrbit * Math.sin(azI) - rotationSpeed(latDeg);
  const vy = vOrbit * Math.cos(azI);
  return Math.atan2(vx, vy) / DEG;
}
/** Lowest inclination reachable by a direct ascent equals the latitude. */
export const minDirectInclination = (latDeg: number) => Math.abs(latDeg);

/** Nodal precession rate (rad/s) from J2: dOmega/dt = -1.5 J2 (Re/p)^2 n cos i. */
export function nodalPrecession(aM: number, e: number, incDeg: number) {
  const p = aM * (1 - e * e);
  const n = Math.sqrt(MU_EARTH / (aM * aM * aM));
  return -1.5 * J2 * (R_EQ / p) * (R_EQ / p) * n * Math.cos(incDeg * DEG);
}
/** Inclination (deg) of a sun-synchronous circular orbit at altitude (km): precession = +360 deg / year. */
export function sunSyncInclination(altKm: number) {
  const a = R_EQ + altKm * 1000;
  const target = (2 * Math.PI) / (365.2422 * 86400);
  const n = Math.sqrt(MU_EARTH / (a * a * a));
  const c = -target / (1.5 * J2 * (R_EQ / a) * (R_EQ / a) * n);
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}
/** Time between planar launch windows for an orbital plane that passes over the site twice per sidereal day. */
export const windowsPerSiderealDay = 2;
export const windowSpacingHours = () => SIDEREAL_DAY / 3600 / windowsPerSiderealDay;

/* ------------------------------------ atmosphere ------------------------------------ */

// US Standard Atmosphere 1976 layers (geopotential km): base height, base temperature, lapse K/km, base pressure Pa
const ATM_H = [0, 11, 20, 32, 47, 51, 71, 84.852];
const ATM_T = [288.15, 216.65, 216.65, 228.65, 270.65, 270.65, 214.65, 186.946];
const ATM_L = [-6.5, 0, 1, 2.8, 0, -2.8, -2.0, 0];
const ATM_P = [101325, 22632.06, 5474.889, 868.0187, 110.9063, 66.93887, 3.956420, 0.3733589];
const R_AIR = 287.053;
const GAMMA = 1.4;

export type Air = { rho: number; p: number; T: number; a: number };
const AIR_OUT: Air = { rho: 0, p: 0, T: 0, a: 0 };
/** Atmosphere at geometric altitude (m). Writes into and returns a shared object (no allocation); copy if you keep it. */
export function atmosphere(altM: number, out: Air = AIR_OUT): Air {
  const hKm = Math.max(0, altM) / 1000;
  if (hKm >= 86) {
    // Above 86 km: exponential decay with ~6.5 km scale height from the 86 km value (rough; drag is negligible here).
    const h86 = 86;
    const rho86 = 6.958e-6;
    const p86 = 0.3734 * Math.exp(-(h86 - 84.852) / 5.6);
    const k = Math.exp(-(hKm - h86) / 6.5);
    out.rho = rho86 * k;
    out.p = Math.max(0, p86 * k);
    out.T = 186.9;
    out.a = Math.sqrt(GAMMA * R_AIR * 186.9);
    return out;
  }
  const H = (hKm * R_EARTH) / (R_EARTH + hKm * 1000); // geopotential km
  let i = 0;
  while (i < 7 && H >= ATM_H[i + 1]) i++;
  const dh = H - ATM_H[i];
  const L = ATM_L[i];
  let T: number;
  let p: number;
  if (L === 0) {
    T = ATM_T[i];
    p = ATM_P[i] * Math.exp((-G0 * dh * 1000) / (R_AIR * T));
  } else {
    T = ATM_T[i] + L * dh;
    p = ATM_P[i] * Math.pow(T / ATM_T[i], -G0 / (R_AIR * (L / 1000)));
  }
  out.T = T;
  out.p = p;
  out.rho = p / (R_AIR * T);
  out.a = Math.sqrt(GAMMA * R_AIR * T);
  return out;
}

/** Dynamic pressure q = 1/2 rho v^2 (Pa). */
export const dynamicPressure = (rho: number, v: number) => 0.5 * rho * v * v;
/** Drag force = q * Cd * A. */
export const dragForce = (q: number, cd: number, area: number) => q * cd * area;

/** Rough Cd(Mach) for a slender launch vehicle: subsonic ~0.28, transonic peak ~0.55, supersonic fall to ~0.27 (approximate). */
export function cdVsMach(m: number) {
  if (m < 0.8) return 0.28;
  if (m < 1.1) return 0.28 + ((m - 0.8) / 0.3) * 0.27;
  if (m < 1.6) return 0.55 - ((m - 1.1) / 0.5) * 0.17;
  if (m < 3) return 0.38 - ((m - 1.6) / 1.4) * 0.08;
  return 0.3 - Math.min(0.03, (m - 3) * 0.01);
}

/* ---------------------------------- re-entry physics ---------------------------------- */

export const SUTTON_GRAVES_K = 1.7415e-4; // SI, Earth air, W/m^2 per sqrt(kg/m^3 / m) per (m/s)^3
/** Stagnation-point convective heat flux q = k sqrt(rho / Rn) v^3 (W/m^2). */
export const stagnationHeatFlux = (rho: number, noseRadius: number, v: number) => SUTTON_GRAVES_K * Math.sqrt(rho / noseRadius) * v * v * v;
/** Allen-Eggers peak deceleration of a ballistic entry (m/s^2): v^2 sin(gamma) / (2 e H). Independent of ballistic coefficient. */
export const peakDecelBallistic = (v: number, gammaDeg: number, scaleHeight = 7200) => (v * v * Math.sin(Math.abs(gammaDeg) * DEG)) / (2 * Math.E * scaleHeight);
/** Terminal velocity under parachute: sqrt(2 m g / (rho Cd A)). */
export const terminalVelocity = (mass: number, rho: number, cd: number, area: number, g = G0) => Math.sqrt((2 * mass * g) / (rho * cd * area));
/** Suicide-burn stopping distance: v^2 / (2 (a - g)) where a = thrust / mass. */
export const stoppingDistance = (v: number, thrust: number, mass: number, g = G0) => {
  const net = thrust / mass - g;
  return net > 0 ? (v * v) / (2 * net) : Infinity;
};

/* ----------------------------------- delta-v budget ----------------------------------- */

export type LeoBudget = {
  orbital: number; // circular orbital speed at altitude
  gravity: number; // gravity loss (typical)
  drag: number;
  steering: number;
  rotation: number; // subtracted bonus
  total: number;
};
/** Typical delta-v budget to LEO. Losses are representative values (gravity 1.2-1.5 km/s, drag 0.1-0.2 km/s, steering ~0.1 km/s). */
export function leoBudget(altKm = 200, latDeg = 28.5, azDeg = 90, losses = { gravity: 1350, drag: 150, steering: 100 }): LeoBudget {
  const orbital = circularVelocity(R_EARTH + altKm * 1000);
  const rotation = rotationBonus(latDeg, azDeg);
  return { orbital, ...losses, rotation, total: orbital + losses.gravity + losses.drag + losses.steering - rotation };
}

/* ------------------------------------- launch windows ------------------------------------- */

export const SIDEREAL_RATE_DEG_PER_H = 360 / (SIDEREAL_DAY / 3600); // ~15.041 deg/h
/**
 * Planar launch windows for a target orbit plane (inclination inc, node longitude RAAN, both in degrees) from a site at
 * latitude lat. The site's local sidereal time (lst, deg) sweeps through the plane twice per sidereal day:
 * ascending (north-going) pass when lst = RAAN + asin(tan lat / tan inc), descending when lst = RAAN + 180 - that angle.
 * Returns hours until each, or NaN if inc < |lat| (plane never passes over the site).
 */
export function launchWindows(latDeg: number, incDeg: number, raanDeg: number, lstNowDeg: number) {
  const x = Math.tan(latDeg * DEG) / Math.tan(incDeg * DEG);
  if (!isFinite(x) || Math.abs(x) > 1) return { ascendingH: NaN, descendingH: NaN, offsetDeg: NaN };
  const d = Math.asin(x) / DEG;
  const mod = (a: number) => ((a % 360) + 360) % 360;
  return {
    ascendingH: mod(raanDeg + d - lstNowDeg) / SIDEREAL_RATE_DEG_PER_H,
    descendingH: mod(raanDeg + 180 - d - lstNowDeg) / SIDEREAL_RATE_DEG_PER_H,
    offsetDeg: d,
  };
}
/** Plane error (deg of node angle) if you launch dtHours away from the in-plane instant: Earth turns 15.04 deg/h. */
export const planeErrorDeg = (dtHours: number) => dtHours * SIDEREAL_RATE_DEG_PER_H;
/** Dihedral angle between planes when the node is off by dRaan deg (small-angle: about dRaan * sin(inc)). */
export function planeAngle(incDeg: number, dRaanDeg: number) {
  const i = incDeg * DEG, o = dRaanDeg * DEG;
  return Math.acos(Math.cos(i) * Math.cos(i) + Math.sin(i) * Math.sin(i) * Math.cos(o)) / DEG;
}
