// Pure stellar-astrophysics logic for the "astro" module. No DOM, no React: unit-testable.
// Values are textbook / literature numbers; tracks are SCHEMATIC (see MODULE_astro.md).

export const MSUN_KG = 1.98847e30;
export const LSUN_W = 3.828e26;
export const RSUN_M = 6.957e8;
export const TSUN_K = 5772;
export const G = 6.6743e-11;
export const C = 2.99792458e8;
export const K_B = 1.380649e-23;
export const M_H = 1.6735575e-27;
export const M_P = 1.67262192e-27;
export const SIGMA_T = 6.6524587e-29;
export const MJUP_IN_MSUN = 1 / 1047.57;
export const MEV_J = 1.602176634e-13;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------------------------------------------------------- main sequence

/** Main-sequence luminosity (Lsun) from mass (Msun): piecewise mass-luminosity relation (Salaris & Cassisi 2005). */
export function msLuminosity(m: number): number {
  if (m < 0.43) return 0.23 * Math.pow(m, 2.3);
  if (m < 2) return Math.pow(m, 4);
  if (m < 55) return 1.4 * Math.pow(m, 3.5);
  return 32000 * m;
}

/** Main-sequence radius (Rsun), rough power law. */
export function msRadius(m: number): number {
  return m < 1 ? Math.pow(m, 0.8) : Math.pow(m, 0.57);
}

export function teffFromLR(lsun: number, rsun: number): number {
  return TSUN_K * Math.pow(lsun / (rsun * rsun), 0.25);
}

/** Main-sequence lifetime in Myr: t = 10 Gyr * (M/L), floored at ~3 Myr for the most massive stars. */
export function msLifetimeMyr(m: number): number {
  return Math.max(3, 1e4 * (m / msLuminosity(m)));
}

export type SpectralLetter = "O" | "B" | "A" | "F" | "G" | "K" | "M" | "L" | "T";
export function spectralClass(teff: number): SpectralLetter {
  if (teff >= 30000) return "O";
  if (teff >= 10000) return "B";
  if (teff >= 7500) return "A";
  if (teff >= 6000) return "F";
  if (teff >= 5200) return "G";
  if (teff >= 3700) return "K";
  if (teff >= 2400) return "M";
  if (teff >= 1300) return "L";
  return "T";
}

/** Mass (Msun) for a representative main-sequence star of each spectral class (matches the base sim). */
export const CLASS_MASS: Record<string, number> = { O: 25, B: 9, A: 2, F: 1.3, G: 1, K: 0.7, M: 0.3 };

// ---------------------------------------------------------------- evolutionary tracks (schematic)

export type PhaseId =
  | "pms" // pre-main-sequence (Hayashi + Henyey)
  | "ms"
  | "sg" // subgiant / hook
  | "rgb" // red giant branch (or red supergiant ascent)
  | "hb" // helium-core burning: horizontal branch / red clump / blue loop
  | "agb"
  | "pn" // post-AGB sweep + planetary nebula
  | "wd"
  | "rsg" // red supergiant
  | "bsg" // blue/yellow supergiant (blue loop, or hot massive)
  | "end"; // supernova endpoint

export type Waypoint = { logT: number; logL: number; phase: PhaseId; ageMyr: number; label?: string };
export type Track = {
  mass: number;
  waypoints: Waypoint[];
  fate: "brown dwarf" | "he-wd" | "co-wd" | "one-wd" | "neutron star" | "black hole";
  fateText: string;
  lifetimeMyr: number;
};

export const DEUTERIUM_LIMIT_MSUN = 13 * MJUP_IN_MSUN; // ~0.0124
export const HYDROGEN_LIMIT_MSUN = 0.075;
export const HELIUM_FLASH_MAX = 2.3;
export const CORE_COLLAPSE_MIN = 8; // 8-10 depending on metallicity/rotation: label approximate
export const BH_DIRECT_MIN = 20; // approximate

/** Hayashi-line effective temperature (K), approx: the coolest a fully convective star of mass m can be in equilibrium. */
export function hayashiTeff(m: number): number {
  return 3800 + 700 * Math.log10(Math.max(0.1, m)) + (m > 1 ? 0 : 0) + 200;
}

export function zamsPoint(m: number): { logT: number; logL: number } {
  const L = msLuminosity(m) * 0.75;
  const R = msRadius(m) * 0.9;
  return { logT: Math.log10(teffFromLR(L, R)), logL: Math.log10(L) };
}
export function tamsPoint(m: number): { logT: number; logL: number } {
  const z = zamsPoint(m);
  const lm = Math.log10(Math.max(m, 0.1));
  const dL = m < 0.8 ? 0.1 : 0.3 + 0.1 * clamp(lm, 0, 1.2);
  const dT = m < 0.8 ? -0.005 : -0.02 - 0.05 * clamp(lm, 0, 1.5);
  return { logT: z.logT + dT, logL: z.logL + dL };
}

/** Build a schematic evolutionary track in the HR diagram. Ages are approximate Myr. */
export function buildTrack(mass: number): Track {
  const m = clamp(mass, 0.01, 120);
  const life = msLifetimeMyr(m);
  const z = zamsPoint(m);
  const t = tamsPoint(m);
  const W: Waypoint[] = [];
  const add = (logT: number, logL: number, phase: PhaseId, ageMyr: number, label?: string) =>
    W.push({ logT, logL, phase, ageMyr: Math.max(0.001, ageMyr), label });

  // pre-main sequence: Hayashi descent then horizontal Henyey track
  const tH = Math.log10(hayashiTeff(m));
  const pmsLen = clamp(30 * Math.pow(m, -2.2), 0.05, 60);
  const fullyConv = m < 0.35;
  add(tH, z.logL + (fullyConv ? 1.2 : 1.6), "pms", 0.001, "Hayashi track");
  add(tH + 0.0, z.logL + (fullyConv ? 0.1 : 0.2), "pms", pmsLen * 0.6);
  add(z.logT, z.logL, "ms", pmsLen, "ZAMS");
  add(lerp(z.logT, t.logT, 0.5), lerp(z.logL, t.logL, 0.5), "ms", pmsLen + life * 0.55);
  add(t.logT, t.logL, "ms", pmsLen + life, "TAMS");
  const a0 = pmsLen + life;

  if (m < HYDROGEN_LIMIT_MSUN) {
    return { mass: m, waypoints: W.slice(0, 2), fate: "brown dwarf", fateText: "Never fuses hydrogen: cools forever as a brown dwarf.", lifetimeMyr: Infinity };
  }
  if (m < 0.5) {
    // fully-convective red dwarfs: slowly brighten/bluen then become helium WDs (not within the age of the universe)
    add(z.logT + 0.04, z.logL + 0.5, "sg", a0 + life * 0.1, "blue-dwarf phase (theory)");
    add(z.logT - 0.02, z.logL - 1.5, "wd", a0 + life * 0.3, "helium white dwarf");
    add(3.9, -4.6, "wd", a0 + life * 1.5);
    return { mass: m, waypoints: W, fate: "he-wd", fateText: "Burns for trillions of years (10^12 yr and up), then becomes a helium white dwarf. Older than the Universe, so none has done it yet.", lifetimeMyr: life };
  }
  if (m < CORE_COLLAPSE_MIN) {
    const heFlash = m < HELIUM_FLASH_MAX;
    const tipL = heFlash ? 3.4 : 3.0 + 0.25 * Math.log10(m);
    const tipT = 3.5;
    add(t.logT - 0.04, t.logL + 0.15, "sg", a0 + life * 0.04, "subgiant");
    add(3.68, t.logL + 0.2, "rgb", a0 + life * 0.11, "base of RGB");
    add(tipT + 0.02, tipL, "rgb", a0 + life * 0.14, heFlash ? "RGB tip: helium flash" : "red giant");
    if (heFlash) {
      add(3.67, 1.7, "hb", a0 + life * 0.141, "horizontal branch / red clump");
      add(3.7, 1.75, "hb", a0 + life * 0.151);
    } else {
      add(3.62, tipL - 0.3, "hb", a0 + life * 0.141, "helium burning");
      add(3.78, tipL - 0.1, "hb", a0 + life * 0.148, "blue loop (Cepheid)");
      add(3.62, tipL - 0.25, "hb", a0 + life * 0.155);
    }
    add(3.5, 3.45 + 0.2 * Math.log10(m), "agb", a0 + life * 0.158, "asymptotic giant branch");
    add(3.48, 3.8 + 0.25 * Math.log10(m), "agb", a0 + life * 0.1585, "thermal pulses, heavy mass loss");
    add(4.0, 3.75 + 0.25 * Math.log10(m), "pn", a0 + life * 0.1587, "post-AGB");
    add(5.0, 3.8 + 0.2 * Math.log10(m), "pn", a0 + life * 0.15872, "planetary nebula, central star");
    add(5.0, 1.5, "wd", a0 + life * 0.1588, "hot white dwarf");
    add(4.2, -1.0, "wd", a0 + life * 0.16);
    add(3.9, -3.6, "wd", a0 + life * 0.25, "cooling white dwarf");
    return { mass: m, waypoints: W, fate: "co-wd", fateText: m < HELIUM_FLASH_MAX ? "Red giant, helium flash, AGB, planetary nebula, then a carbon-oxygen white dwarf (about 0.5-0.6 Msun for the Sun)." : "Skips the helium flash, burns helium quietly, then becomes a carbon-oxygen white dwarf (about 0.6-1.1 Msun).", lifetimeMyr: life };
  }
  // massive
  const rsgL = z.logL + 0.25;
  add(3.58, rsgL, "rsg", a0 + life * 0.1, "red supergiant");
  if (m < 25) {
    add(3.9 + 0.1 * Math.log10(m), rsgL - 0.1, "bsg", a0 + life * 0.18, "blue loop (yellow supergiant)");
    add(3.56, rsgL, "rsg", a0 + life * 0.2);
  } else {
    add(4.4, rsgL, "bsg", a0 + life * 0.15, "hot: Wolf-Rayet / LBV tendency");
  }
  const endT = m < 25 ? 3.55 : 4.6;
  add(endT, rsgL + 0.05, "end", a0 + life * 0.2, "core collapse");
  const ns = m < BH_DIRECT_MIN;
  return {
    mass: m,
    waypoints: W,
    fate: ns ? "neutron star" : "black hole",
    fateText: ns ? "Fuses up to an iron core, collapses, explodes as a Type II supernova and leaves a neutron star (borderline cases ~8-10 Msun may be electron-capture)." : "Iron core collapses; most or all of the star can fall into a black hole (with or without a supernova). Threshold ~20 Msun is approximate.",
    lifetimeMyr: life,
  };
}

export function trackPosition(track: Track, p: number): { logT: number; logL: number; ageMyr: number; phase: PhaseId; label?: string } {
  const w = track.waypoints;
  if (w.length === 1) return { logT: w[0].logT, logL: w[0].logL, ageMyr: w[0].ageMyr, phase: w[0].phase, label: w[0].label };
  const s = clamp(p, 0, 1) * (w.length - 1);
  const i = Math.min(w.length - 2, Math.floor(s));
  const f = s - i;
  const a = w[i], b = w[i + 1];
  const age = Math.exp(lerp(Math.log(a.ageMyr), Math.log(b.ageMyr), f));
  const phase = f < 0.5 ? a.phase : b.phase;
  return { logT: lerp(a.logT, b.logT, f), logL: lerp(a.logL, b.logL, f), ageMyr: age, phase, label: f < 0.5 ? a.label : b.label };
}

/** Cepheid/RR Lyrae instability strip edges (approximate): log Teff at a given log L. */
export function instabilityStrip(logL: number): { blue: number; red: number } {
  return { blue: 3.93 - 0.027 * (logL - 1), red: 3.86 - 0.03 * (logL - 1) };
}
export function inInstabilityStrip(logT: number, logL: number): boolean {
  if (logL < 0.8) return false;
  const s = instabilityStrip(logL);
  return logT <= s.blue && logT >= s.red;
}

export function formatAge(ageMyr: number): string {
  if (ageMyr >= 1000) return `${(ageMyr / 1000).toPrecision(3)} Gyr`;
  if (ageMyr >= 1) return `${ageMyr.toPrecision(3)} Myr`;
  return `${(ageMyr * 1000).toPrecision(2)} kyr`;
}

// ---------------------------------------------------------------- limits and thresholds

/** Jeans mass (Msun) for temperature T (K), number density n (particles per cm^3, all species), mean molecular weight mu. */
export function jeansMass(tK: number, nCm3: number, mu = 2.33): number {
  const rho = nCm3 * 1e6 * mu * M_H; // kg/m^3
  const mj = Math.pow((5 * K_B * tK) / (G * mu * M_H), 1.5) * Math.sqrt(3 / (4 * Math.PI * rho));
  return mj / MSUN_KG;
}

/** Eddington luminosity (Lsun) for mass in Msun (ionised hydrogen). ~3.2e4 Lsun per Msun. */
export function eddingtonLuminosity(m: number): number {
  return ((4 * Math.PI * G * m * MSUN_KG * M_P * C) / SIGMA_T) / LSUN_W;
}
/** L / L_Edd for a main-sequence star: rises with mass and flattens just under 1 above ~55 Msun (why very massive stars shed mass in winds). */
export function eddingtonRatioMS(m: number): number {
  return msLuminosity(m) / eddingtonLuminosity(m);
}

/** Chandrasekhar mass (Msun) = 1.4558 * (2/mu_e)^2. mu_e = 2 for C/O. */
export function chandrasekharMass(muE = 2): number {
  return 1.4558 * Math.pow(2 / muE, 2);
}
export const CHANDRA = 1.44;
export const CARBON_IGNITION_WD = 1.38; // carbon ignites at ~1.37-1.38 Msun, just under the limit
export const TOV_RANGE: [number, number] = [2.2, 2.9];
export const HEAVIEST_NS = { mass: 2.35, err: 0.17, name: "PSR J0952-0607" }; // as of 2026, approximate

/** White-dwarf radius (Rsun), Nauenberg (1972): R = 0.0112 * sqrt((M/Mch)^(-2/3) - (M/Mch)^(2/3)) for mu_e=2. Zero at Mch. */
export function wdRadius(m: number, mch = CHANDRA): number {
  const x = clamp(m / mch, 1e-3, 1);
  return 0.0112 * Math.sqrt(Math.pow(x, -2 / 3) - Math.pow(x, 2 / 3));
}

export function remnantTypeForCore(coreMass: number): "wd" | "neutron star" | "black hole" | "none" {
  if (coreMass < CHANDRA) return "wd";
  if (coreMass < TOV_RANGE[0]) return "neutron star";
  if (coreMass > TOV_RANGE[1]) return "black hole";
  return "neutron star";
}

/** Deuterium-burning and hydrogen-burning object classification by mass in Msun. */
export function objectClass(m: number): string {
  if (m < DEUTERIUM_LIMIT_MSUN) return "planet";
  if (m < HYDROGEN_LIMIT_MSUN) return "brown dwarf";
  return "star";
}

/** Total neutrino energy of a core-collapse event ~ gravitational binding energy of the proto-neutron star: ~0.6 G M^2/R. Joules. */
export function neutrinoBurstEnergy(nsMassMsun = 1.4, radiusKm = 12): number {
  const M = nsMassMsun * MSUN_KG;
  return 0.6 * (G * M * M) / (radiusKm * 1e3);
}
export function neutrinoCount(energyJ: number, meanMeV = 12): number {
  return energyJ / (meanMeV * MEV_J);
}
/** Neutrinos through a detector of area A (m^2) at distance d (m): N / (4 pi d^2) * A * (cross-section efficiency not included). */
export function neutrinoFluence(nTotal: number, distanceLy: number): number {
  const d = distanceLy * 9.4607e15;
  return nTotal / (4 * Math.PI * d * d); // per m^2
}

/** Events in a Super-Kamiokande-class water Cherenkov detector (22.5 kt fiducial): ~7,000 at 10 kpc (32,600 ly), scaling as 1/d^2. Approximate. */
export function detectorEvents(distanceLy: number): number {
  return 7000 * Math.pow(32616 / distanceLy, 2);
}

// ---------------------------------------------------------------- IMF (Kroupa 2001) and sampling

const IMF_BREAKS: Array<[number, number, number]> = [
  [0.01, 0.08, -0.3],
  [0.08, 0.5, -1.3],
  [0.5, 150, -2.3],
];
function imfSegments() {
  const segs: { lo: number; hi: number; a: number; k: number; w: number }[] = [];
  let k = 1;
  for (let i = 0; i < IMF_BREAKS.length; i++) {
    const [lo, hi, a] = IMF_BREAKS[i];
    if (i > 0) {
      const [, plo, pa] = IMF_BREAKS[i - 1];
      void plo;
      k = k * Math.pow(lo, pa) / Math.pow(lo, a);
    }
    const w = (k * (Math.pow(hi, a + 1) - Math.pow(lo, a + 1))) / (a + 1);
    segs.push({ lo, hi, a, k, w });
  }
  return segs;
}
const SEGS = imfSegments();
const TOTAL_W = SEGS.reduce((s, x) => s + x.w, 0);

/** Kroupa IMF dN/dm (unnormalised, continuous). */
export function imf(m: number): number {
  for (const s of SEGS) if (m >= s.lo && m < s.hi) return s.k * Math.pow(m, s.a);
  return 0;
}
/** Inverse-CDF sample of the IMF for u in [0,1). */
export function sampleImf(u: number): number {
  let target = u * TOTAL_W;
  for (const s of SEGS) {
    if (target <= s.w || s === SEGS[SEGS.length - 1]) {
      const e = s.a + 1;
      const lo = Math.pow(s.lo, e), hi = Math.pow(s.hi, e);
      const f = clamp(target / s.w, 0, 1);
      return Math.pow(lo + f * (hi - lo), 1 / e);
    }
    target -= s.w;
  }
  return 0.1;
}
/** Fraction of stars (m >= 0.08) heavier than m. */
export function imfFractionAbove(m: number): number {
  const stars = SEGS.slice(1);
  const total = stars.reduce((s, x) => s + x.w, 0);
  let above = 0;
  for (const s of stars) {
    if (m >= s.hi) continue;
    const lo = Math.max(m, s.lo);
    above += (s.k * (Math.pow(s.hi, s.a + 1) - Math.pow(lo, s.a + 1))) / (s.a + 1);
  }
  return above / total;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- nuclear physics

/** Weizsacker semi-empirical binding energy per nucleon (MeV). */
export function bindingPerNucleon(A: number, Z?: number): number {
  const z = Z ?? Math.round(A / (1.98 + 0.0155 * Math.pow(A, 2 / 3)));
  const n = A - z;
  const aV = 15.75, aS = 17.8, aC = 0.711, aA = 23.7, aP = 11.18;
  let pair = 0;
  if (z % 2 === 0 && n % 2 === 0) pair = aP / Math.sqrt(A);
  else if (z % 2 === 1 && n % 2 === 1) pair = -aP / Math.sqrt(A);
  const B = aV * A - aS * Math.pow(A, 2 / 3) - (aC * z * (z - 1)) / Math.cbrt(A) - (aA * (A - 2 * z) * (A - 2 * z)) / A + pair;
  return B / A;
}

/** Energy released (MeV) by H->He: 4 p -> He-4 + 2e+ + 2 nu. 26.73 MeV total; ~0.7% of the rest mass. */
export const HHE_MEV = 26.73;
export const HHE_MASS_FRACTION = 0.00712;

export type BurnStage = {
  id: string;
  name: string;
  fuel: string;
  ash: string;
  tempMK: number; // ignition temperature, millions of K
  minMass: number; // Msun, minimum initial mass to reach it
  duration25: string; // for a 25 Msun star
  reaction: string;
};
export const BURN_STAGES: BurnStage[] = [
  { id: "h", name: "Hydrogen burning", fuel: "H", ash: "He", tempMK: 15, minMass: 0.08, duration25: "~7 million years", reaction: "pp chain (Sun) / CNO cycle (>~1.3 Msun)" },
  { id: "he", name: "Helium burning", fuel: "He", ash: "C, O", tempMK: 100, minMass: 0.5, duration25: "~700,000 years", reaction: "3 He-4 -> C-12 (triple-alpha), C-12 + He-4 -> O-16" },
  { id: "c", name: "Carbon burning", fuel: "C", ash: "Ne, Na, Mg", tempMK: 600, minMass: 8, duration25: "~200 years", reaction: "C-12 + C-12 -> Ne-20 + He-4 (and Na-23 + p)" },
  { id: "ne", name: "Neon burning", fuel: "Ne", ash: "O, Mg", tempMK: 1200, minMass: 10, duration25: "~1 year", reaction: "Ne-20 photodisintegrates, He-4 + Ne-20 -> Mg-24" },
  { id: "o", name: "Oxygen burning", fuel: "O", ash: "Si, S", tempMK: 1500, minMass: 10, duration25: "~6 months", reaction: "O-16 + O-16 -> Si-28 + He-4 (and S-32)" },
  { id: "si", name: "Silicon burning", fuel: "Si", ash: "Fe-group (Ni-56)", tempMK: 2700, minMass: 10, duration25: "~1 day", reaction: "alpha-capture quasi-equilibrium up to Ni-56 -> Co-56 -> Fe-56" },
];
/** Highest stage reached (index in BURN_STAGES) by initial mass; -1 = none (brown dwarf). 8-10 Msun is a model-dependent boundary. */
export function maxBurnStage(mass: number): number {
  let idx = -1;
  for (let i = 0; i < BURN_STAGES.length; i++) if (mass >= BURN_STAGES[i].minMass) idx = i;
  return idx;
}
export function makesIron(mass: number): boolean {
  return maxBurnStage(mass) === BURN_STAGES.length - 1;
}

// ---------------------------------------------------------------- Sun

export const SUN = {
  coreTempMK: 15.7,
  coreDensityGcc: 150,
  fusionRadius: 0.25,
  radiativeTo: 0.713,
  photosphereK: 5772,
  massConvertedTonnesPerS: (LSUN_W / (C * C)) / 1000,
  hydrogenFusedTonnesPerS: 6.2e8,
};

/** NOAA/Mount Wilson style active-region climatology (illustrative 24 h flare probabilities, percent). Approximate. */
export type MagClass = "alpha" | "beta" | "beta-gamma" | "beta-gamma-delta";
export const FLARE_PROB: Record<MagClass, { C: number; M: number; X: number }> = {
  alpha: { C: 5, M: 0.5, X: 0.05 },
  beta: { C: 35, M: 4, X: 0.5 },
  "beta-gamma": { C: 75, M: 20, X: 3 },
  "beta-gamma-delta": { C: 95, M: 55, X: 15 },
};

/** Sunspot cycle shape: smoothed sunspot number vs phase (0-1), Hathaway-like asymmetric rise. Peak ~ amplitude. */
export function sunspotCycle(phase: number, amplitude = 160): number {
  const x = clamp(phase, 0, 1);
  const peak = 0.36; // maximum arrives about 4 years into an 11-year cycle
  const f = x < peak ? Math.pow(x / peak, 1.6) : Math.pow(Math.max(0, 1 - (x - peak) / (1 - peak)), 1.4);
  return amplitude * f + 2;
}

/** Geomagnetic response: Dst-ish scale, CME transit time (hours) from speed (km/s) over 1 AU. */
export function cmeTransitHours(speedKms: number): number {
  return (1.496e8 / speedKms) / 3600;
}
export function noaaGScale(kp: number): string {
  if (kp >= 9) return "G5 extreme";
  if (kp >= 8) return "G4 severe";
  if (kp >= 7) return "G3 strong";
  if (kp >= 6) return "G2 moderate";
  if (kp >= 5) return "G1 minor";
  return "quiet";
}
