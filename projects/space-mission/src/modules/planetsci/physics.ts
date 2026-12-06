// planetsci: pure calculators (no DOM, no React). All SI unless a name says otherwise.
// Many of these are deliberately simple "toy-grade" models; each one says so where it matters.

export const G_CONST = 6.6743e-11;
export const SIGMA = 5.670374419e-8;
export const S0 = 1361; // W/m2, solar constant at 1 AU
export const AU = 1.495978707e11;
export const R_EARTH = 6.371e6;
export const M_EARTH = 5.972e24;
export const MEGATON = 4.184e15; // J
export const K_BOLTZ = 1.380649e-23;
export const AMU = 1.66053907e-27;
export const YEAR = 3.15576e7; // s (Julian year)

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/* ---------- gravity, escape, atmospheric retention ---------- */
export const surfaceGravity = (massKg: number, radiusM: number) => (G_CONST * massKg) / (radiusM * radiusM);
export const escapeVelocity = (massKg: number, radiusM: number) => Math.sqrt((2 * G_CONST * massKg) / radiusM);
export const circularVelocity = (massKg: number, radiusM: number) => Math.sqrt((G_CONST * massKg) / radiusM);

/** Jeans parameter lambda = m * vesc^2 / (2 k T) = (escape energy)/(thermal energy). Higher = better retained. */
export function jeansParameter(vescMs: number, molMassU: number, tempK: number) {
  return (molMassU * AMU * vescMs * vescMs) / (2 * K_BOLTZ * tempK);
}
export type Retention = "escapes quickly" | "leaks over geologic time" | "thermally retained";
export function retention(lambda: number): Retention {
  if (lambda < 10) return "escapes quickly";
  if (lambda < 30) return "leaks over geologic time";
  return "thermally retained";
}

/* ---------- energy balance / greenhouse (single grey layer) ---------- */
export const solarFlux = (lumSun: number, distAU: number) => (S0 * lumSun) / (distAU * distAU);
export const absorbedFlux = (flux: number, albedo: number) => (flux * (1 - albedo)) / 4;
export const equilibriumTemp = (flux: number, albedo: number) => Math.pow(absorbedFlux(flux, albedo) / SIGMA, 0.25);
/** Grey-atmosphere surface temperature: Ts = Te (1 + 3/4 tau)^(1/4). */
export const surfaceTemp = (te: number, tau: number) => te * Math.pow(1 + 0.75 * tau, 0.25);
/** Effective emissivity of the grey atmosphere: OLR = eps * sigma * Ts^4. */
export const emissivity = (tau: number) => 1 / (1 + 0.75 * tau);
/** Optical depth that reproduces a measured surface temperature. */
export const tauForSurface = (te: number, ts: number) => (Math.pow(ts / te, 4) - 1) / 0.75;

/** Ice-albedo feedback: 0.62 when frozen (<=250 K), 0.30 when warm (>=280 K), linear between. Toy values. */
export function iceAlbedo(T: number, warm = 0.3, frozen = 0.62) {
  const f = clamp((T - 250) / 30, 0, 1);
  return frozen + (warm - frozen) * f;
}

export type ClimateParams = { flux: number; tau: number; warmAlbedo?: number; frozenAlbedo?: number; fixedAlbedo?: number };
const albedoAt = (T: number, p: ClimateParams) => (p.fixedAlbedo !== undefined ? p.fixedAlbedo : iceAlbedo(T, p.warmAlbedo ?? 0.3, p.frozenAlbedo ?? 0.62));
/** Net flux into the surface-atmosphere column, W/m2. Zero = equilibrium. */
export function netFlux(T: number, p: ClimateParams) {
  return (p.flux * (1 - albedoAt(T, p))) / 4 - emissivity(p.tau) * SIGMA * T ** 4;
}
/** One explicit step; C = heat capacity in J/m2/K (ocean mixed layer ~ 4e8). Returns new T. */
export function stepClimate(T: number, p: ClimateParams, dtSeconds: number, C = 4e8) {
  const sub = Math.max(1, Math.ceil(dtSeconds / (0.2 * YEAR)));
  const h = dtSeconds / sub;
  let t = T;
  for (let i = 0; i < sub; i++) t += (h * netFlux(t, p)) / C;
  return t;
}
export type Equilibrium = { T: number; stable: boolean };
/** All equilibria of the 0-D model by scanning sign changes of netFlux on 100..1000 K. */
export function equilibria(p: ClimateParams): Equilibrium[] {
  const out: Equilibrium[] = [];
  let prevT = 100;
  let prevF = netFlux(prevT, p);
  for (let T = 101; T <= 1000; T += 1) {
    const f = netFlux(T, p);
    if (prevF === 0 || prevF * f < 0) {
      let lo = prevT, hi = T;
      for (let i = 0; i < 40; i++) {
        const mid = (lo + hi) / 2;
        if (netFlux(lo, p) * netFlux(mid, p) <= 0) hi = mid; else lo = mid;
      }
      const r = (lo + hi) / 2;
      out.push({ T: r, stable: netFlux(r - 0.5, p) > 0 && netFlux(r + 0.5, p) < 0 });
    }
    prevT = T;
    prevF = f;
  }
  return out;
}

/** Faint young Sun (Gough 1981 style): L(t) = L0 / (1 + 0.4 (1 - t/4.57 Gyr)); t = age in Gyr. */
export const sunLuminosity = (ageGyr: number) => 1 / (1 + 0.4 * (1 - ageGyr / 4.57));
/** Habitable zone edges (AU) for luminosity L (solar units). Kopparapu et al. 2013 Sun values scaled by sqrt(L); ignores the spectral shift. */
export function habitableZone(lum: number) {
  const s = Math.sqrt(lum);
  return { runawayInner: 0.97 * s, outer: 1.7 * s, recentVenus: 0.75 * s, earlyMars: 1.77 * s };
}
/** Absorbed stellar flux beyond which an Earth-like ocean planet loses its water (runaway greenhouse), approx. W/m2. */
export const RUNAWAY_LIMIT = 280;
export type PlanetState = "snowball" | "cold" | "temperate" | "hot" | "runaway";
export function classifyClimate(T: number, absorbed: number): PlanetState {
  if (absorbed >= RUNAWAY_LIMIT || T > 400) return "runaway";
  if (T < 255) return "snowball";
  if (T < 273) return "cold";
  if (T <= 320) return "temperate";
  return "hot";
}

/* ---------- Mars terraforming toy (clearly speculative) ---------- */
/** Optical depth of a CO2 atmosphere: power law through Mars (6.1 mbar -> 0.1) and Venus (92 bar -> ~148). Toy fit. */
export const co2Tau = (pBar: number) => 4.78 * Math.pow(Math.max(pBar, 1e-6), 0.759);
export type MarsInput = { co2Mbar: number; superGasPpm: number; albedo: number; lumSun?: number };
export function marsClimate(i: MarsInput) {
  const flux = solarFlux(i.lumSun ?? 1, 1.524);
  const tau = co2Tau(i.co2Mbar / 1000) + 0.03 * i.superGasPpm;
  const te = equilibriumTemp(flux, i.albedo);
  const ts = surfaceTemp(te, tau);
  return { flux, tau, te, ts, liquidWater: ts >= 273.15 && i.co2Mbar >= 6.1 };
}
/** CO2 realistically accessible in polar caps + regolith, mbar (Jakosky & Edwards 2018: ~ a few to ~20 mbar). */
export const MARS_CO2_ACCESSIBLE_MBAR = 20;

/* ---------- impacts ---------- */
export const sphereMass = (diameterM: number, density: number) => (Math.PI / 6) * density * diameterM ** 3;
export const kineticEnergy = (massKg: number, vMs: number) => 0.5 * massKg * vMs * vMs;
export const toMegatons = (joules: number) => joules / MEGATON;

export type ImpactInput = {
  diameterM: number;
  speedKms: number;
  density: number; // impactor kg/m3
  angleDeg?: number; // from horizontal, 45 default
  targetDensity?: number; // 2500 default
  gravity?: number; // target surface g, 9.81 default
  atmosphere?: boolean; // true on Earth
};
export type ImpactResult = {
  mass: number;
  energyJ: number;
  megatons: number;
  outcome: "ground impact" | "airburst" | "no atmosphere";
  burstAltitudeKm: number | null;
  transientDiameterKm: number | null;
  craterDiameterKm: number | null;
  craterDepthKm: number | null;
  complex: boolean;
  energyAtGroundMt: number;
};
const H_ATM = 8000; // m scale height
const RHO0 = 1.0; // kg/m3, Collins et al. 2005 sea-level value in their model

/** Simplified after Collins, Melosh & Marcus (2005) "Earth Impact Effects Program". Order-of-magnitude. */
export function impact(i: ImpactInput): ImpactResult {
  const L = i.diameterM;
  const v = i.speedKms * 1000;
  const rho = i.density;
  const th = ((i.angleDeg ?? 45) * Math.PI) / 180;
  const rt = i.targetDensity ?? 2500;
  const g = i.gravity ?? 9.81;
  const mass = sphereMass(L, rho);
  const E = kineticEnergy(mass, v);
  let outcome: ImpactResult["outcome"] = i.atmosphere === false ? "no atmosphere" : "ground impact";
  let burstKm: number | null = null;
  let vGround = v;
  let eGround = E;
  if (i.atmosphere !== false) {
    const Y = Math.pow(10, 2.107 + 0.0624 * Math.sqrt(rho)); // strength, Pa
    const If = (4.07 * 2 * H_ATM * Y) / (rho * L * v * v * Math.sin(th));
    if (If < 1) {
      const zStar = -H_ATM * (Math.log((Y) / (RHO0 * v * v)) + 1.308 - 0.314 * If - 1.303 * Math.sqrt(1 - If));
      const rhoStar = RHO0 * Math.exp(-zStar / H_ATM);
      const ell = L * Math.sin(th) * Math.sqrt(rho / (2 * rhoStar));
      const zb = zStar - 2 * H_ATM * Math.log(1 + (ell / (2 * H_ATM)) * Math.sqrt(49 - 1));
      if (zb > 0) {
        outcome = "airburst";
        burstKm = zb / 1000;
        vGround = 0;
        eGround = 0;
      } else {
        // Broke up but pancaked fragments still reach the ground: assume heavy slowing.
        vGround = v * 0.6;
        eGround = kineticEnergy(mass, vGround);
      }
    }
  }
  let Dtc: number | null = null, Dfr: number | null = null, depth: number | null = null, complex = false;
  if (outcome !== "airburst") {
    const Lg = L; // ignoring mass loss
    Dtc = 1.161 * Math.pow(rho / rt, 1 / 3) * Math.pow(Lg, 0.78) * Math.pow(vGround, 0.44) * Math.pow(g, -0.22) * Math.pow(Math.sin(th), 1 / 3);
    const Dc = 3200 * (9.81 / g); // simple-complex transition, m
    if (Dtc * 1.25 < Dc) {
      Dfr = 1.25 * Dtc;
      depth = Dfr / 5; // simple bowl ~ d/D 0.2
    } else {
      complex = true;
      Dfr = (1.17 * Math.pow(Dtc, 1.13)) / Math.pow(Dc, 0.13);
      depth = 1044 * Math.pow(Dfr / 1000, 0.301); // Pike 1977 style, m
    }
    Dtc /= 1000; Dfr /= 1000; depth /= 1000;
  }
  return { mass, energyJ: E, megatons: toMegatons(E), outcome, burstAltitudeKm: burstKm, transientDiameterKm: Dtc, craterDiameterKm: Dfr, craterDepthKm: depth, complex, energyAtGroundMt: toMegatons(eGround) };
}

/** Rough damage radii from energy in Mt (very approximate, 'airburst-like' scaling from Glasstone-Dolan / Collins). */
export function damageRadii(megatons: number) {
  const y = Math.max(megatons, 1e-6);
  return {
    severeKm: 2.2 * Math.cbrt(y) * 1, // ~20 kPa overpressure, buildings collapse
    windowsKm: 8 * Math.cbrt(y), // ~1 kPa, glass breaks
  };
}
/** Average interval between Earth impacts of at least this energy (Brown et al. 2002 flavour; very approximate). */
export function impactIntervalYears(megatons: number) {
  // N(>E) ~ 3.7 E^-0.9 per year for E in kt (Brown 2002): E in kt.
  const kt = megatons * 1000;
  return 1 / (3.7 * Math.pow(Math.max(kt, 1e-3), -0.9));
}

/* ---------- Torino scale (simplified) ---------- */
export function torino(energyMt: number, probability: number): number {
  const p = probability;
  if (energyMt < 1 || p < 1e-6) return 0;
  const band = energyMt < 100 ? 0 : energyMt < 1e5 ? 1 : 2; // local, regional, global
  if (p >= 0.99) return 8 + band;
  if (p >= 0.01) return band === 0 ? 3 : band === 1 ? (p < 0.5 ? 4 : 5) : p < 0.5 ? 6 : 7;
  if (p < 1e-4) return 1;
  return band === 0 ? 1 : 2;
}

/* ---------- planetary defence ---------- */
/** Effective capture radius (m) including gravitational focusing for approach speed vInf (m/s). */
export function captureRadius(vInfMs: number) {
  const vesc = escapeVelocity(M_EARTH, R_EARTH);
  return R_EARTH * Math.sqrt(1 + (vesc * vesc) / (vInfMs * vInfMs));
}
/** Along-track shift at Earth arrival from an impulse dv applied tYears before impact: ~ 3 dv t (secular drift). */
export const alongTrackShift = (dvMs: number, tYears: number) => 3 * dvMs * tYears * YEAR;
/** Required along-track dv (m/s) to shift the encounter by `shiftM` with lead time tYears. */
export const requiredDv = (shiftM: number, tYears: number) => shiftM / (3 * tYears * YEAR);
/** Kinetic impactor: dv = beta * m * v / M (beta = momentum enhancement, DART measured ~3.6 on Dimorphos). */
export const kineticDv = (beta: number, scMassKg: number, scSpeedMs: number, targetMassKg: number) => (beta * scMassKg * scSpeedMs) / targetMassKg;
/** Gravity tractor: spacecraft of mass m hovering at distance d (centre to centre) pulls with a = G m / d^2. */
export const tractorAccel = (scMassKg: number, distM: number) => (G_CONST * scMassKg) / (distM * distM);
/** Shift from a constant acceleration a applied for T years before impact: 3 a T^2 / 2 (in metres, T in s). */
export const tractorShift = (a: number, tYears: number) => 1.5 * a * (tYears * YEAR) ** 2;

export type DefenceInput = {
  diameterM: number;
  density: number;
  approachKms: number; // v_inf
  warningYears: number;
  impactors: number;
  impactorKg: number;
  impactorKms: number;
  beta: number;
  tractorKg: number; // 0 = none
  tractorYears: number; // dwell time
};
export function defence(i: DefenceInput) {
  const M = sphereMass(i.diameterM, i.density);
  const need = captureRadius(i.approachKms * 1000);
  const dvKi = i.impactors * kineticDv(i.beta, i.impactorKg, i.impactorKms * 1000, M);
  // Kinetic impactors arrive ~1 year before the end of warning minus a 2-yr build/launch/cruise time.
  const tKi = Math.max(0, i.warningYears - 2);
  const shiftKi = alongTrackShift(dvKi, tKi);
  const dwell = Math.min(i.tractorYears, Math.max(0, i.warningYears - 2));
  const aT = i.tractorKg > 0 ? tractorAccel(i.tractorKg, i.diameterM * 0.5 + 100) : 0;
  const shiftT = tractorShift(aT, dwell);
  const total = shiftKi + shiftT;
  const energyMt = toMegatons(kineticEnergy(M, Math.hypot(i.approachKms * 1000, 11.2e3)));
  return { mass: M, needShiftM: need, shiftKiM: shiftKi, shiftTractorM: shiftT, totalShiftM: total, dvKi, deflected: total >= need, energyMt, requiredDvMs: requiredDv(need, Math.max(i.warningYears - 2, 0.01)) };
}

/* ---------- tides, Moon, eclipses support ---------- */
/** Ratio of lunar to solar tide-raising force: (Mm/Ms)(ds/dm)^3 ~ 2.2. */
export function moonToSunTide(mMoon = 7.342e22, mSun = 1.9885e30, dMoon = 3.844e8, dSun = AU) {
  return (mMoon / mSun) * Math.pow(dSun / dMoon, 3);
}
/** Tide-raising strength (relative to the Moon at mean distance) for a body of mass m at distance d. */
export const tidalStrength = (m: number, d: number) => m / d ** 3;
export const SYNODIC_MONTH = 29.530588861; // days
export const MOON_RECESSION_CM_YR = 3.82; // Lunar Laser Ranging
export const MOON_DIST_KM = 384400;
export const recededDistanceKm = (yearsFromNow: number, rateCmYr = MOON_RECESSION_CM_YR) => MOON_DIST_KM + (rateCmYr * 1e-5) * yearsFromNow;
export const angularSizeDeg = (radiusKm: number, distKm: number) => (2 * Math.atan(radiusKm / distKm) * 180) / Math.PI;
/** Illuminated fraction for phase angle given Moon age in days since new. */
export const illumination = (ageDays: number) => 0.5 * (1 - Math.cos((2 * Math.PI * ageDays) / SYNODIC_MONTH));
export function phaseName(ageDays: number) {
  const a = ((ageDays % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  const f = a / SYNODIC_MONTH;
  if (f < 0.03 || f > 0.97) return "New Moon";
  if (f < 0.22) return "Waxing crescent";
  if (f < 0.28) return "First quarter";
  if (f < 0.47) return "Waxing gibbous";
  if (f < 0.53) return "Full Moon";
  if (f < 0.72) return "Waning gibbous";
  if (f < 0.78) return "Last quarter";
  return "Waning crescent";
}

/* ---------- daily insolation, seasons, Milankovitch ---------- */
/** Daily-mean top-of-atmosphere insolation (W/m2) at latitude latDeg, solar declination decl (rad), distance factor (r0/r)^2. */
export function dailyInsolation(latDeg: number, decl: number, rr2 = 1, s0 = S0) {
  const phi = (latDeg * Math.PI) / 180;
  const x = -Math.tan(phi) * Math.tan(decl);
  const h0 = x >= 1 ? 0 : x <= -1 ? Math.PI : Math.acos(x);
  return (s0 / Math.PI) * rr2 * (h0 * Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.sin(h0));
}
/** Solar declination for ecliptic longitude lambda (rad) and obliquity eps (rad). */
export const declination = (lambda: number, eps: number) => Math.asin(Math.sin(eps) * Math.sin(lambda));
/** Year curve (12 samples) of daily insolation at latitude for a given obliquity (circular orbit). */
export function seasonCurve(latDeg: number, tiltDeg: number, n = 24) {
  const out: number[] = [];
  for (let k = 0; k < n; k++) {
    const lam = (2 * Math.PI * k) / n; // 0 = March equinox
    out.push(dailyInsolation(latDeg, declination(lam, (tiltDeg * Math.PI) / 180)));
  }
  return out;
}
/**
 * Synthetic Milankovitch orbital elements at time tKyr (kyr from now, negative = past).
 * Periods are the real dominant ones (obliquity 41 kyr, precession ~23/19 kyr, eccentricity ~100/400 kyr) but the phases and
 * amplitudes are illustrative, NOT the Laskar et al. 2004 solution.
 */
export function orbitalElements(tKyr: number) {
  const tau = 2 * Math.PI;
  const ecc = clamp(0.0275 + 0.0125 * Math.cos((tau * tKyr) / 100 + 1.3) + 0.0115 * Math.cos((tau * tKyr) / 413 + 0.4) + 0.006 * Math.cos((tau * tKyr) / 124 + 2.2), 0.0, 0.06);
  const obliq = 23.3 + 1.15 * Math.cos((tau * tKyr) / 41 + 0.6);
  const varpi = ((tau * tKyr) / 22 + 1.0) % tau; // longitude of perihelion measured from moving equinox
  return { ecc, obliq, varpi };
}
/** Summer-solstice (NH) daily insolation at latitude using the synthetic elements; the classic "65 N" Milankovitch curve. */
export function solsticeInsolation(tKyr: number, latDeg = 65) {
  const { ecc, obliq, varpi } = orbitalElements(tKyr);
  const lam = Math.PI / 2; // NH summer solstice
  const nu = lam - varpi;
  const rr = (1 + ecc * Math.cos(nu)) / (1 - ecc * ecc);
  return dailyInsolation(latDeg, (obliq * Math.PI) / 180, rr * rr);
}

/* ---------- Drake ---------- */
export type Drake = { R: number; fp: number; ne: number; fl: number; fi: number; fc: number; L: number };
export const drake = (d: Drake) => d.R * d.fp * d.ne * d.fl * d.fi * d.fc * d.L;
/** Probability we are alone in the Galaxy given N expected technological civilisations at any time (Poisson). */
export const probAlone = (n: number) => Math.exp(-n);

/* ---------- misc ---------- */
export const dayLengthHours = (periodHours: number) => Math.abs(periodHours);
export const fmtSci = (x: number, d = 2) => (x === 0 ? "0" : Math.abs(x) >= 1e4 || Math.abs(x) < 0.01 ? x.toExponential(d) : x.toFixed(Math.abs(x) < 10 ? d : 0));
