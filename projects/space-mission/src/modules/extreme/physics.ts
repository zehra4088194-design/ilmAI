// Pure physics helpers for the "extreme" module. SI units. Constants: CODATA 2018 (rounded).
export const G = 6.6743e-11;
export const C = 299792458;
export const HBAR = 1.054571817e-34;
export const KB = 1.380649e-23;
export const SIGMA_SB = 5.670374419e-8;
export const M_SUN = 1.98847e30;
export const M_JUP = 1.89813e27;
export const L_SUN = 3.828e26;
export const AU = 1.495978707e11;
export const YEAR = 3.15576e7; // Julian year, s
export const AGE_UNIVERSE_S = 13.8e9 * YEAR;
export const T_CMB = 2.7255;

/** Schwarzschild radius r_s = 2GM/c^2 (m). */
export const schwarzschildRadius = (m: number) => (2 * G * m) / (C * C);
/** Hawking temperature T = hbar c^3 / (8 pi G M k_B) (K). */
export const hawkingTemperature = (m: number) => (HBAR * C ** 3) / (8 * Math.PI * G * m * KB);
/** Photon-only, blackbody (no greybody factors) power P = hbar c^6 / (15360 pi G^2 M^2) (W). Real value is a few times larger once other species open up. */
export const hawkingPower = (m: number) => (HBAR * C ** 6) / (15360 * Math.PI * G * G * m * m);
/** Evaporation time t = 5120 pi G^2 M^3 / (hbar c^4) (s), photon-only estimate. */
export const evaporationTime = (m: number) => (5120 * Math.PI * G * G * m ** 3) / (HBAR * C ** 4);
/** Mass left after time t for a hole of initial mass m0 (kg). M(t) = M0 (1 - t/tau)^(1/3). */
export function massAtTime(m0: number, t: number): number {
  const tau = evaporationTime(m0);
  const f = Math.min(1, Math.max(0, t / tau));
  return m0 * Math.cbrt(1 - f);
}
/** Bekenstein-Hawking entropy S/k_B = 4 pi G M^2 / (hbar c). */
export const bhEntropyOverKB = (m: number) => (4 * Math.PI * G * m * m) / (HBAR * C);
/** Mass whose Hawking temperature equals the CMB: heavier holes currently absorb more than they emit. */
export const cmbCrossoverMass = (tCmb = T_CMB) => (HBAR * C ** 3) / (8 * Math.PI * G * KB * tCmb);
/** Largest mass that evaporates within time t (s). Inverse of evaporationTime. */
export const maxMassForLifetime = (t: number) => Math.cbrt((t * HBAR * C ** 4) / (5120 * Math.PI * G * G));

/** Kerr: horizon radius in units of GM/c^2 for spin a (0..1). */
export const kerrHorizon = (a: number) => 1 + Math.sqrt(Math.max(0, 1 - a * a));
/** Kerr: ergosphere (static limit) radius in units of GM/c^2 at polar angle theta. */
export const kerrErgosphere = (a: number, theta: number) => 1 + Math.sqrt(Math.max(0, 1 - a * a * Math.cos(theta) ** 2));
/** Fraction of the total mass-energy that is rotational (extractable in principle): 1 - M_irr/M. a=1 gives ~29.3%. */
export const extractableFraction = (a: number) => 1 - Math.sqrt((1 + Math.sqrt(Math.max(0, 1 - a * a))) / 2);
/** Wald (1974) bound for the single-split Penrose process efficiency at extreme spin: (sqrt2 - 1)/2 ~ 20.7%. */
export const PENROSE_SINGLE_SPLIT_MAX = (Math.SQRT2 - 1) / 2;

/** Sagan's continuous Kardashev index K = (log10 P - 6) / 10 with P in watts. */
export const kardashevIndex = (powerW: number) => (Math.log10(powerW) - 6) / 10;
export const powerForKardashev = (k: number) => 10 ** (10 * k + 6);
/** Years for exponential growth at rate (fraction per year) from p0 to p1. */
export const yearsToGrow = (p0: number, p1: number, rate: number) => (rate <= 0 ? Infinity : Math.log(p1 / p0) / Math.log(1 + rate));
/** Equilibrium temperature of a thin Dyson shell at radius r (m) around luminosity L (W), radiating from one face: sigma T^4 = L / (4 pi r^2). */
export const dysonShellTemperature = (r: number, lum = L_SUN) => Math.pow(lum / (4 * Math.PI * r * r * SIGMA_SB), 0.25);
/** Mass of a spherical shell (kg) with given thickness (m) and density (kg/m^3). */
export const dysonShellMass = (r: number, thickness: number, density: number) => 4 * Math.PI * r * r * thickness * density;
/** Von Neumann probe expansion: effective frontier speed (fraction of c) for hops of d ly at speed v (fraction of c) with a replication pause (yr). */
export const probeFrontierSpeed = (v: number, hopLy: number, pauseYr: number) => hopLy / (hopLy / v + pauseYr);
export const probeGalaxyCrossingYears = (v: number, hopLy: number, pauseYr: number, galaxyLy = 100000) =>
  galaxyLy / probeFrontierSpeed(v, hopLy, pauseYr);

/** Ellis-Bronnikov (zero-tidal, Morris-Thorne) throat profile: circumferential radius at proper distance z from the throat. */
export const ellisRadius = (z: number, b: number) => b * Math.cosh(z / b);
/** Schwarzschild (Flamm paraboloid) embedding: r(z) = rs + z^2 / (4 rs). Minimum r = rs (not a traversable throat). */
export const flammRadius = (z: number, rs: number) => rs + (z * z) / (4 * rs);
/** Order-of-magnitude negative mass scale for a Morris-Thorne throat of radius b (m): ~ b c^2 / G (model-dependent factor ~1/2..1). */
export const exoticMassScale = (b: number) => (b * C * C) / G;

/** Alcubierre top-hat shape function f(rs) (1 inside the bubble, 0 far outside); sigma = wall steepness. */
export function alcubierreShape(rs: number, radius: number, sigma: number): number {
  const d = Math.tanh(sigma * radius);
  return (Math.tanh(sigma * (rs + radius)) - Math.tanh(sigma * (rs - radius))) / (2 * d);
}
/** d f / d rs (analytic). */
export function alcubierreShapeDeriv(rs: number, radius: number, sigma: number): number {
  const d = Math.tanh(sigma * radius);
  const s1 = 1 / Math.cosh(sigma * (rs + radius)) ** 2;
  const s2 = 1 / Math.cosh(sigma * (rs - radius)) ** 2;
  return (sigma * (s1 - s2)) / (2 * d);
}
/** Volume expansion theta = v_s (x_s / r_s) f'(r_s). Negative ahead of the ship (contraction), positive behind (expansion). */
export function alcubierreExpansion(xs: number, ys: number, radius: number, sigma: number, v: number): number {
  const r = Math.hypot(xs, ys) || 1e-9;
  return v * (xs / r) * alcubierreShapeDeriv(r, radius, sigma);
}
/** Toy grid displacement along x: D = k v f(r); its x-derivative is k * theta so lines bunch ahead and spread behind. */
export const warpDisplacement = (xs: number, ys: number, radius: number, sigma: number, v: number, k: number) =>
  k * v * alcubierreShape(Math.hypot(xs, ys), radius, sigma);

/** Big Rip: time remaining (s) from now for constant w < -1 (Caldwell, Kamionkowski & Weinberg 2003 approximation). Infinity if w >= -1. */
export function bigRipSeconds(w: number, h0KmSMpc = 70, omegaM = 0.3): number {
  if (w >= -1) return Infinity;
  const h0 = (h0KmSMpc * 1000) / 3.0857e22; // 1/s
  return 2 / (3 * Math.abs(1 + w) * h0 * Math.sqrt(1 - omegaM));
}

/** Format a duration in seconds with sensible units. */
export function fmtDuration(s: number): string {
  if (!Number.isFinite(s)) return "never";
  if (s < 1e-3) return `${sci(s)} s`;
  if (s < 60) return `${s.toPrecision(3)} s`;
  if (s < 3600) return `${(s / 60).toPrecision(3)} min`;
  if (s < 86400) return `${(s / 3600).toPrecision(3)} h`;
  if (s < YEAR) return `${(s / 86400).toPrecision(3)} days`;
  const y = s / YEAR;
  if (y < 1e6) return `${y.toPrecision(3)} yr`;
  return `${sci(y)} yr`;
}
/** Scientific notation "a.b×10^n". */
export function sci(x: number, digits = 2): string {
  if (x === 0) return "0";
  if (!Number.isFinite(x)) return x > 0 ? "∞" : "-∞";
  const e = Math.floor(Math.log10(Math.abs(x)));
  const m = x / 10 ** e;
  if (e >= -2 && e <= 3) return x.toPrecision(digits + 1);
  return `${m.toFixed(digits - 1)}×10${sup(e)}`;
}
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
const sup = (n: number) => String(n).replace(/[0-9-]/g, (c) => SUP[c] ?? c);
export const fmtMass = (kg: number) => {
  if (kg >= 0.1 * M_SUN) return `${(kg / M_SUN).toPrecision(3)} M☉`;
  return `${sci(kg)} kg`;
};
export const fmtLength = (m: number) => {
  if (m >= 1e9) return `${sci(m / 1e3)} km`;
  if (m >= 1e3) return `${(m / 1e3).toPrecision(3)} km`;
  if (m >= 1e-3) return `${m.toPrecision(3)} m`;
  return `${sci(m)} m`;
};
