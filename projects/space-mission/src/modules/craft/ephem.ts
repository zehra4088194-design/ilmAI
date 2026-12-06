// Approximate ephemerides for the Mission Map. Planet positions use the JPL "Keplerian elements for approximate
// positions of the major planets" (valid 1800-2050, errors of order 0.001-0.01 AU for inner planets and a few
// hundredths of an AU for the outer ones: plenty for a map). Everything else is schematic and labelled as such.
import type { BodyId } from "./types.ts";

export const AU_KM = 149597870.7;
export const C_KM_S = 299792.458;
export const DAY_MS = 86400000;
export const J2000_MS = Date.UTC(2000, 0, 1, 12);
const D2R = Math.PI / 180;

export type V3 = { x: number; y: number; z: number };

/** [a, da, e, de, I, dI, L, dL, varpi, dvarpi, Omega, dOmega] (per Julian century). */
const EL: Record<string, number[]> = {
  mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus: [0.72333566, 0.0000039, 0.00677672, -0.00004107, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  earth: [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0],
  mars: [1.52371034, 0.00001847, 0.0933941, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn: [9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
  uranus: [19.18916464, -0.00196176, 0.04725744, -0.00004397, 0.77263783, -0.00242939, 313.23810451, 428.48202785, 170.9542763, 0.40805281, 74.01692503, 0.04240589],
  neptune: [30.06992276, 0.00026291, 0.00859048, 0.00005105, 1.77004347, 0.00035372, -55.12002969, 218.45945325, 44.96476227, -0.32241464, 131.78422574, -0.00508664],
};
export const PLANETS = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"] as const;
export type PlanetId = (typeof PLANETS)[number];

export const parseDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12);
};
export const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const norm360 = (a: number) => ((a % 360) + 360) % 360;
const norm180 = (a: number) => ((a + 180) % 360 + 360) % 360 - 180;

export function solveKepler(Mrad: number, e: number): number {
  let E = Mrad + e * Math.sin(Mrad);
  for (let i = 0; i < 8; i++) {
    const d = (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-10) break;
  }
  return E;
}

/** Heliocentric ecliptic J2000 position of a planet (AU). Earth = Earth-Moon barycentre. */
export function planetPos(id: PlanetId, ms: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
  const p = EL[id];
  const T = (ms - J2000_MS) / (36525 * DAY_MS);
  const a = p[0] + p[1] * T, e = p[2] + p[3] * T, I = (p[4] + p[5] * T) * D2R;
  const L = p[6] + p[7] * T, vp = p[8] + p[9] * T, Om = (p[10] + p[11] * T) * D2R;
  const w = vp * D2R - Om;
  const E = solveKepler(norm180(L - vp) * D2R, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(Om), sO = Math.sin(Om), cI = Math.cos(I), sI = Math.sin(I);
  out.x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  out.y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  out.z = sw * sI * xp + cw * sI * yp;
  return out;
}
export const planetPeriodYr = (id: PlanetId) => Math.pow(EL[id][0], 1.5);
export const planetElements = (id: PlanetId) => ({ a: EL[id][0], e: EL[id][2] });
export const earthLonDeg = (ms: number) => {
  const p = planetPos("earth", ms);
  return norm360(Math.atan2(p.y, p.x) / D2R);
};

/** Sampled orbit polyline of a planet (AU), 2D; used for the orbit rings. */
export function orbitPoints(id: PlanetId, n = 96): Float32Array {
  const out = new Float32Array(n * 2);
  const p = EL[id], a = p[0], e = p[2], vp = p[8] * D2R;
  for (let i = 0; i < n; i++) {
    const E = (i / n) * 2 * Math.PI;
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const c = Math.cos(vp), s = Math.sin(vp);
    out[i * 2] = c * x - s * y;
    out[i * 2 + 1] = s * x + c * y;
  }
  return out;
}

/** Planar Kepler orbit position (AU). w = longitude of perihelion (deg), M = mean anomaly at epoch (deg). */
export function keplerPos(a: number, e: number, wDeg: number, M0Deg: number, epMs: number, ms: number, out: V3): V3 {
  const n = 360 / (Math.pow(a, 1.5) * 365.25); // deg/day
  const M = norm180(M0Deg + n * ((ms - epMs) / DAY_MS)) * D2R;
  const E = solveKepler(M, e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const c = Math.cos(wDeg * D2R), s = Math.sin(wDeg * D2R);
  out.x = c * xp - s * yp;
  out.y = s * xp + c * yp;
  out.z = 0;
  return out;
}

/** Ecliptic lon/lat (deg) + radius -> cartesian. */
export function sph(r: number, lonDeg: number, latDeg: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
  const cl = Math.cos(latDeg * D2R);
  out.x = r * cl * Math.cos(lonDeg * D2R);
  out.y = r * cl * Math.sin(lonDeg * D2R);
  out.z = r * Math.sin(latDeg * D2R);
  return out;
}
/** Equatorial RA/Dec (deg) -> ecliptic lon/lat (deg). */
export function eqToEcl(raDeg: number, decDeg: number): { lon: number; lat: number } {
  const eps = 23.4392911 * D2R, ra = raDeg * D2R, de = decDeg * D2R;
  const sinB = Math.sin(de) * Math.cos(eps) - Math.cos(de) * Math.sin(eps) * Math.sin(ra);
  const y = Math.sin(ra) * Math.cos(eps) + Math.tan(de) * Math.sin(eps);
  return { lat: Math.asin(sinB) / D2R, lon: norm360(Math.atan2(y, Math.cos(ra)) / D2R) };
}
export const dist3 = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const len3 = (a: V3) => Math.hypot(a.x, a.y, a.z);

/** Moon: mean elongation phase only (circular orbit at the mean distance). Good to a few degrees. */
export function moonOffset(ms: number, out: V3 = { x: 0, y: 0, z: 0 }): V3 {
  const d = (ms - J2000_MS) / DAY_MS;
  const L = (218.316 + 13.176396 * d) * D2R;
  const r = 384400 / AU_KM;
  out.x = r * Math.cos(L); out.y = r * Math.sin(L); out.z = 0;
  return out;
}

/** Orbital period (s) of a body-centred orbit from periapsis/apoapsis altitudes (km), GM in km^3/s^2. */
export function periodSec(GM: number, radiusKm: number, perKm: number, apoKm: number) {
  const a = radiusKm + (perKm + apoKm) / 2;
  return 2 * Math.PI * Math.sqrt((a * a * a) / GM);
}

export type LightTime = { value: number; unit: "s" | "min" | "h" | "days"; text: string };
export function lightTime(km: number): LightTime {
  const s = km / C_KM_S;
  if (s < 90) return { value: s, unit: "s", text: `${s < 10 ? s.toFixed(1) : Math.round(s)} s` };
  if (s < 5400) return { value: s / 60, unit: "min", text: `${(s / 60).toFixed(s < 600 ? 1 : 0)} min` };
  if (s < 48 * 3600) return { value: s / 3600, unit: "h", text: `${(s / 3600).toFixed(1)} light-hours` };
  return { value: s / 86400, unit: "days", text: `${(s / 86400).toFixed(2)} light-days` };
}
export function fmtKm(km: number): string {
  if (km < 1000) return `${km.toFixed(0)} km`;
  if (km < 1e7) return `${Math.round(km).toLocaleString("en-US")} km`;
  if (km < 1e9) return `${(km / 1e6).toFixed(1)} million km`;
  return `${(km / 1e9).toFixed(2)} billion km`;
}
export const fmtAU = (au: number) => `${au >= 100 ? au.toFixed(1) : au >= 10 ? au.toFixed(2) : au.toFixed(3)} AU`;

export const BODY_ORDER: BodyId[] = ["sun", "mercury", "venus", "earth", "moon", "mars", "jupiter", "saturn", "uranus", "neptune"];
