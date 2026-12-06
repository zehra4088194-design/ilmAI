/**
 * Pure physics helpers for the "deep" module (exoplanets, stellar phenomena).
 * No DOM, no engine imports: runs under `node --experimental-strip-types --test`.
 * Units are noted on every function. Models are textbook-level approximations.
 */

export const AU_KM = 149_597_870.7;
export const R_SUN_KM = 695_700;
export const R_EARTH_KM = 6_371;
export const R_JUP_KM = 71_492;
export const M_EARTH_KG = 5.972e24;
export const M_JUP_KG = 1.898e27;
export const M_SUN_KG = 1.989e30;
export const G_SI = 6.6743e-11;
export const M_JUP_EARTH = 317.8;
export const R_JUP_EARTH = 11.209;
export const R_SUN_AU = R_SUN_KM / AU_KM;
export const DAYS_PER_YEAR = 365.25;

/** Kepler's third law. Mass in M☉, period in days -> semi-major axis in AU. */
export function keplerA(starMassSolar: number, periodDays: number): number {
  const years = periodDays / DAYS_PER_YEAR;
  return Math.cbrt(starMassSolar * years * years);
}

/** Mass in M☉, a in AU -> period in days. */
export function keplerPeriodDays(starMassSolar: number, aAU: number): number {
  return Math.sqrt((aAU * aAU * aAU) / starMassSolar) * DAYS_PER_YEAR;
}

/** Stellar flux at distance a (AU) from a star of luminosity L (L☉), in units of Earth's flux. */
export const insolation = (lumSolar: number, aAU: number): number => lumSolar / (aAU * aAU);

/** Equilibrium temperature (K) of a rapidly rotating planet. Bond albedo default 0.3 (Earth ~0.3). */
export function equilibriumTempK(lumSolar: number, aAU: number, albedo = 0.3): number {
  return 278.3 * Math.pow(lumSolar, 0.25) * Math.pow(1 - albedo, 0.25) / Math.sqrt(aAU);
}

/** Luminosity (L☉) from radius (R☉) and effective temperature (K). */
export const luminosity = (radiusSolar: number, teffK: number): number => radiusSolar * radiusSolar * Math.pow(teffK / 5772, 4);

// ---------------------------------------------------------------- habitable zone

/**
 * Kopparapu et al. (2013) habitable-zone fits for a 1 M⊕ planet:
 * Seff = S0 + aT + bT² + cT³ + dT⁴, T = Teff - 5780 K. Valid ~2600-7200 K; we clamp outside.
 * Rows: [S0, a, b, c, d].
 */
const KOP = {
  recentVenus: [1.776, 2.136e-4, 2.533e-8, -1.332e-11, -3.097e-15],
  runaway: [1.107, 1.332e-4, 1.58e-8, -8.308e-12, -1.931e-15],
  maxGreenhouse: [0.356, 6.171e-5, 1.698e-9, -3.198e-12, -5.575e-16],
  earlyMars: [0.32, 5.547e-5, 1.526e-9, -2.874e-12, -5.011e-16],
} as const;

function seff(row: readonly number[], teffK: number): number {
  const t = Math.min(7200, Math.max(2600, teffK)) - 5780;
  return row[0]! + row[1]! * t + row[2]! * t * t + row[3]! * t ** 3 + row[4]! * t ** 4;
}

export type HzFluxLimits = {
  /** Flux (S⊕) above which the planet is too hot even by optimistic standards. */
  hotOptimistic: number;
  /** Conservative hot edge (runaway greenhouse). */
  hotConservative: number;
  /** Conservative cold edge (maximum greenhouse). */
  coldConservative: number;
  /** Optimistic cold edge (early Mars). */
  coldOptimistic: number;
};

export function hzFluxLimits(teffK: number): HzFluxLimits {
  return {
    hotOptimistic: seff(KOP.recentVenus, teffK),
    hotConservative: seff(KOP.runaway, teffK),
    coldConservative: seff(KOP.maxGreenhouse, teffK),
    coldOptimistic: seff(KOP.earlyMars, teffK),
  };
}

export type HabitableZone = {
  optimisticInner: number;
  conservativeInner: number;
  conservativeOuter: number;
  optimisticOuter: number;
};

/** Habitable-zone edges in AU for a star with luminosity L (L☉) and Teff (K). */
export function habitableZone(lumSolar: number, teffK: number): HabitableZone {
  const f = hzFluxLimits(teffK);
  const d = (s: number) => Math.sqrt(lumSolar / Math.max(s, 1e-6));
  return {
    optimisticInner: d(f.hotOptimistic),
    conservativeInner: d(f.hotConservative),
    conservativeOuter: d(f.coldConservative),
    optimisticOuter: d(f.coldOptimistic),
  };
}

export type HzStatus = "too-hot" | "optimistic-hot" | "conservative" | "optimistic-cold" | "too-cold";

export function hzStatus(lumSolar: number, teffK: number, aAU: number): HzStatus {
  const s = insolation(lumSolar, aAU);
  const f = hzFluxLimits(teffK);
  if (s > f.hotOptimistic) return "too-hot";
  if (s > f.hotConservative) return "optimistic-hot";
  if (s >= f.coldConservative) return "conservative";
  if (s >= f.coldOptimistic) return "optimistic-cold";
  return "too-cold";
}

export const HZ_STATUS_TEXT: Record<HzStatus, string> = {
  "too-hot": "Too hot: beyond the Recent-Venus limit",
  "optimistic-hot": "Hot edge: inside the optimistic zone only",
  conservative: "Inside the conservative habitable zone",
  "optimistic-cold": "Cold edge: inside the optimistic zone only",
  "too-cold": "Too cold: beyond the early-Mars limit",
};

/** Water-ice condensation ("snow") line in AU for a pre-main-sequence disc around a star of L☉. Hayashi 1981-style scaling: ~2.7 AU for the young Sun. */
export const snowLineAU = (lumSolar: number): number => 2.7 * Math.sqrt(lumSolar);

// ---------------------------------------------------------------- planets

export type PlanetClass = "sub-Earth" | "rocky" | "super-Earth" | "mini-Neptune" | "Neptune-like" | "gas giant" | "super-Jupiter";

/** Chen & Kipping (2017) "Forecaster" mass-radius medians. Mass M⊕ -> radius R⊕. */
export function estimateRadiusEarth(massEarth: number): number {
  if (massEarth < 2.04) return 1.008 * Math.pow(Math.max(massEarth, 0.01), 0.279);
  if (massEarth < 132) return 0.808 * Math.pow(massEarth, 0.589);
  return 17.74 * Math.pow(massEarth, -0.044);
}

export function classifyPlanet(radiusEarth: number, massEarth?: number): PlanetClass {
  if (massEarth !== undefined && massEarth > 4000) return "super-Jupiter";
  if (radiusEarth < 0.8) return "sub-Earth";
  if (radiusEarth < 1.25) return "rocky";
  if (radiusEarth < 1.75) return "super-Earth";
  if (radiusEarth < 3.5) return "mini-Neptune";
  if (radiusEarth < 6) return "Neptune-like";
  return massEarth !== undefined && massEarth > 1500 ? "super-Jupiter" : "gas giant";
}

/** Mean density in g/cm³ from Earth units. Earth = 5.51. */
export const densityGcc = (massEarth: number, radiusEarth: number): number => (5.51 * massEarth) / Math.pow(radiusEarth, 3);

/** Escape speed km/s from Earth units. Earth = 11.19. */
export const escapeKmS = (massEarth: number, radiusEarth: number): number => 11.19 * Math.sqrt(massEarth / radiusEarth);

/** Hot Jupiter: giant planet (> ~0.1 M_J) with a period under ~10 days. */
export const isHotJupiter = (massJup: number, periodDays: number): boolean => massJup >= 0.1 && periodDays < 10;

// ---------------------------------------------------------------- tides

/**
 * Roche limit distance from the planet's centre, same unit as `primaryRadius`.
 * d = k * R_p * (rho_p / rho_m)^(1/3); k = 2.44 for a fluid satellite, 1.26 for a rigid one.
 */
export function rocheLimit(primaryRadius: number, rhoPrimary: number, rhoSatellite: number, fluid = true): number {
  return (fluid ? 2.44 : 1.26) * primaryRadius * Math.cbrt(rhoPrimary / rhoSatellite);
}

/**
 * Order-of-magnitude tidal locking time (years): t ≈ 6 a⁶ R μ / (m_s m_p²) × 10¹⁰ yr
 * (a, R in metres; masses in kg; rigidity μ ≈ 3×10¹⁰ N/m² for rock). Assumes a fast initial spin; real values can differ by 10-100x.
 */
export function tidalLockYears(aMeters: number, satRadiusM: number, satMassKg: number, primaryMassKg: number, rigidity = 3e10): number {
  return 6 * (Math.pow(aMeters, 6) * satRadiusM * rigidity) / (satMassKg * primaryMassKg * primaryMassKg) * 1e10;
}

/** Tidal lock time for a planet around its star, in years, from catalogue-style units. */
export function planetLockYears(aAU: number, starMassSolar: number, massEarth: number, radiusEarth: number): number {
  return tidalLockYears(aAU * AU_KM * 1000, radiusEarth * R_EARTH_KM * 1000, massEarth * M_EARTH_KG, starMassSolar * M_SUN_KG);
}

/** Hill radius, same unit as `aAU`. */
export const hillRadius = (a: number, planetMass: number, starMass: number): number => a * Math.cbrt(planetMass / (3 * starMass));

// ---------------------------------------------------------------- resonances

export type Resonance = { p: number; q: number; ratio: number; errorPct: number };

/** Closest small-integer period ratio p:q (p>q, p<=maxP) to `ratio` = Pouter/Pinner. */
export function nearestResonance(ratio: number, maxP = 9): Resonance {
  let best: Resonance = { p: 1, q: 1, ratio: 1, errorPct: Infinity };
  for (let q = 1; q < maxP; q++) {
    for (let p = q + 1; p <= maxP; p++) {
      const r = p / q;
      const err = (Math.abs(ratio - r) / r) * 100;
      if (err < best.errorPct - 1e-9) best = { p, q, ratio: r, errorPct: err };
    }
  }
  return best;
}

/** Spin-up of `value` into a clean decimal string. */
export function fmt(value: number, digits = 3): string {
  if (!Number.isFinite(value)) return "-";
  const abs = Math.abs(value);
  if (abs === 0) return "0";
  if (abs >= 1000) return Math.round(value).toLocaleString("en-US");
  if (abs >= 100) return value.toFixed(0);
  if (abs >= 10) return value.toFixed(1);
  if (abs >= 1) return value.toFixed(digits > 2 ? 2 : 1);
  if (abs >= 0.01) return value.toFixed(3);
  return value.toExponential(1);
}

export function fmtYears(years: number): string {
  if (!Number.isFinite(years)) return "-";
  if (years < 1e3) return `${Math.round(years)} yr`;
  if (years < 1e6) return `${(years / 1e3).toFixed(years < 1e4 ? 1 : 0)} kyr`;
  if (years < 1e9) return `${(years / 1e6).toFixed(years < 1e7 ? 1 : 0)} Myr`;
  if (years < 1e12) return `${(years / 1e9).toFixed(years < 1e10 ? 1 : 0)} Gyr`;
  return `${(years / 1e12).toFixed(1)} Tyr`;
}

/** Tidal-lock time for display. The formula is order-of-magnitude only, so short times are shown as a bound, not a false-precision number. */
export function fmtLockYears(years: number): string {
  if (!Number.isFinite(years)) return "-";
  if (years < 1e6) return "under ~1 Myr";
  return `~${fmtYears(years)}`;
}
