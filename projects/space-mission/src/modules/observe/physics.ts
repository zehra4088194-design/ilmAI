// Pure formulas for the "observe" module. No DOM, no React: unit-tested with node --test.
// All SI unless the name says otherwise.

export const H = 6.62607015e-34; // J s
export const C = 299792458; // m/s
export const KB = 1.380649e-23; // J/K
export const SIGMA = 5.670374419e-8; // W m^-2 K^-4
export const WIEN_B = 2.897771955e-3; // m K
export const G = 6.6743e-11;
export const M_SUN = 1.98847e30;
export const R_SUN = 6.957e8;
export const L_SUN = 3.828e26;
export const T_SUN = 5772; // K, IAU nominal effective temperature
export const AU = 1.495978707e11;
export const PC = 3.085677581491367e16;
export const LY = 9.4607304725808e15;
export const YEAR = 3.15576e7; // Julian year, s
export const M_JUP = 1.89813e27;
export const R_JUP = 7.1492e7;
export const M_EARTH = 5.972e24;
export const R_EARTH = 6.371e6;
export const ARCSEC = Math.PI / 648000; // rad
export const C_KMS = C / 1000;

// ---------- Blackbody ----------
/** Planck spectral radiance B_lambda(T) in W sr^-1 m^-3. */
export function planckRadiance(lambdaM: number, T: number): number {
  if (lambdaM <= 0 || T <= 0) return 0;
  const x = (H * C) / (lambdaM * KB * T);
  return (2 * H * C * C) / (lambdaM ** 5 * Math.expm1(x));
}
/** Wien displacement: wavelength of peak emission (m). */
export const wienPeak = (T: number) => WIEN_B / T;
/** Temperature from the peak wavelength (K). */
export const tempFromPeak = (lambdaM: number) => WIEN_B / lambdaM;
/** Surface flux sigma T^4, W/m^2. */
export const surfaceFlux = (T: number) => SIGMA * T ** 4;
/** Luminosity in L_sun from radius (R_sun) and effective temperature (K). */
export const luminositySolar = (rSun: number, T: number) => rSun ** 2 * (T / T_SUN) ** 4;
/** Radius in R_sun from luminosity (L_sun) and temperature. */
export const radiusSolar = (lSun: number, T: number) => Math.sqrt(lSun) * (T_SUN / T) ** 2;
/** Photon energy in eV for a wavelength in metres. */
export const photonEnergyEV = (lambdaM: number) => (H * C) / lambdaM / 1.602176634e-19;
export const frequencyHz = (lambdaM: number) => C / lambdaM;

/** Ballesteros (1997) B-V colour index -> effective temperature (K). */
export function bvToTemp(bv: number): number {
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
}

/** Approximate sRGB colour of a blackbody (Tanner Helland fit, valid ~1000-40000 K). */
export function blackbodyRGB(T: number): [number, number, number] {
  const t = Math.min(40000, Math.max(1000, T)) / 100;
  const clamp = (v: number) => Math.round(Math.min(255, Math.max(0, v)));
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return [clamp(r), clamp(g), clamp(b)];
}
export const rgbCss = ([r, g, b]: [number, number, number]) => `rgb(${r},${g},${b})`;

// ---------- Doppler, redshift, Hubble ----------
/** Relativistic Doppler: observed wavelength for a source receding at v (m/s, + = away). */
export function dopplerWavelength(lambda0: number, v: number): number {
  const b = v / C;
  return lambda0 * Math.sqrt((1 + b) / (1 - b));
}
/** Redshift z = (obs - emit)/emit. */
export const redshift = (lambdaObs: number, lambdaEmit: number) => (lambdaObs - lambdaEmit) / lambdaEmit;
/** Recession speed (m/s) from a Doppler redshift (special relativity). */
export function velocityFromZ(z: number): number {
  if (!Number.isFinite(z) || z <= -1) return NaN;
  const s = (1 + z) ** 2;
  return (C * (s - 1)) / (s + 1);
}
/** Hubble's law, v = H0 d. H0 in km/s/Mpc, d in Mpc -> km/s. */
export const hubbleVelocity = (dMpc: number, H0: number) => H0 * dMpc;
/** Low-z distance, d = c z / H0, in Mpc. Only valid for z << 1. */
export const distanceLowZ = (z: number, H0: number) => Number.isFinite(z) && Number.isFinite(H0) && z >= 0 && H0 > 0 ? (C_KMS * z) / H0 : NaN;

function simpson(f: (x: number) => number, a: number, b: number, n = 400): number {
  const h = (b - a) / n;
  let s = f(a) + f(b);
  for (let i = 1; i < n; i++) s += f(a + i * h) * (i % 2 ? 4 : 2);
  return (s * h) / 3;
}
const Ez = (z: number, Om: number) => Math.sqrt(Om * (1 + z) ** 3 + (1 - Om));
/** Flat LambdaCDM comoving distance (Mpc). */
export function comovingDistanceMpc(z: number, H0 = 70, Om = 0.3): number {
  if (z <= 0) return 0;
  return (C_KMS / H0) * simpson((x) => 1 / Ez(x, Om), 0, z);
}
export const luminosityDistanceMpc = (z: number, H0 = 70, Om = 0.3) => (1 + z) * comovingDistanceMpc(z, H0, Om);
/** Lookback time in Gyr. */
export function lookbackTimeGyr(z: number, H0 = 70, Om = 0.3): number {
  if (z <= 0) return 0;
  return (977.792 / H0) * simpson((x) => 1 / ((1 + x) * Ez(x, Om)), 0, z);
}

// ---------- Distance ladder ----------
/** Parallax (arcsec) -> distance (pc). */
export const parallaxToPc = (pArcsec: number) => Number.isFinite(pArcsec) && pArcsec > 0 ? 1 / pArcsec : NaN;
/** Distance error (pc) from a parallax error (both arcsec). sigma_d = d^2 sigma_p. */
export const parallaxDistanceError = (pArcsec: number, sigmaArcsec: number) => pArcsec > 0 && Number.isFinite(pArcsec) && Number.isFinite(sigmaArcsec) && sigmaArcsec >= 0 ? sigmaArcsec / (pArcsec * pArcsec) : NaN;
/** Distance modulus m - M -> distance (pc), with optional extinction A in mag. */
export const distanceFromModulus = (m: number, M: number, A = 0) => 10 ** ((m - M - A + 5) / 5);
export const modulusFromDistance = (dPc: number) => 5 * Math.log10(dPc / 10);
/** Fractional distance error from a magnitude error (mag). */
export const fracDistErrFromMag = (sigmaMag: number) => (Math.LN10 / 5) * sigmaMag;

/** Leavitt law, V band: M_V = -2.43 (log P - 1) - 4.05 (Benedict et al. 2007), P in days. Scatter ~0.3 mag. */
export const cepheidAbsMag = (periodDays: number) => Number.isFinite(periodDays) && periodDays > 0 ? -2.43 * (Math.log10(periodDays) - 1) - 4.05 : NaN;

export type Candle = { id: string; name: string; band: string; M: number; sigma: number; rangeMpc: [number, number] };
// Approximate calibrations, as of ~2024.
export const CANDLES: Candle[] = [
  { id: "rrlyrae", name: "RR Lyrae", band: "V", M: 0.6, sigma: 0.2, rangeMpc: [0.00001, 1.5] },
  { id: "cepheid", name: "Cepheid (via period)", band: "V", M: NaN, sigma: 0.3, rangeMpc: [0.00005, 40] },
  { id: "trgb", name: "Tip of the red-giant branch", band: "I", M: -4.05, sigma: 0.1, rangeMpc: [0.01, 50] },
  { id: "sn1a", name: "Type Ia supernova", band: "B", M: -19.25, sigma: 0.15, rangeMpc: [20, 2000] },
];

// ---------- Exoplanet detection ----------
/** Transit depth (Rp/Rs)^2 with radii in the same unit. */
export const transitDepth = (rp: number, rs: number) => (rp / rs) ** 2;
/** Kepler III: semi-major axis (AU) from stellar mass (M_sun) and period (days). */
export const semiMajorAU = (mStar: number, periodDays: number) => (mStar * (periodDays / 365.25) ** 2) ** (1 / 3);
/** Geometric transit probability Rstar / a (R in R_sun, a in AU). */
export const transitProbability = (rsSun: number, aAU: number) => (rsSun * R_SUN) / (aAU * AU);
/** Transit duration T14 in hours for impact parameter b (circular orbit, sin i ~ 1). */
export function transitDurationHours(periodDays: number, rsSun: number, aAU: number, k: number, b = 0): number {
  const aRs = (aAU * AU) / (rsSun * R_SUN);
  const inner = Math.sqrt(Math.max(0, (1 + k) ** 2 - b * b)) / aRs;
  return ((periodDays * 24) / Math.PI) * Math.asin(Math.min(1, inner));
}
/** Trapezoid transit light curve (limb darkening ignored). t, t0, T14 in the same unit; returns relative flux. */
export function transitFlux(t: number, t0: number, period: number, T14: number, depth: number, k: number): number {
  let ph = (t - t0) % period;
  if (ph > period / 2) ph -= period;
  if (ph < -period / 2) ph += period;
  const x = Math.abs(ph);
  const half = T14 / 2;
  if (x >= half) return 1;
  const ing = Math.max(T14 * (k / (1 + k)), 1e-9);
  if (x <= half - ing) return 1 - depth;
  return 1 - depth * ((half - x) / ing);
}

/** RV semi-amplitude (m/s). Mp in M_jup, Ms in M_sun, P in days. Lovis & Fischer 2010 form. */
export function rvSemiAmplitude(mpJup: number, msSun: number, periodDays: number, e = 0, sini = 1): number {
  const mpSun = mpJup * (M_JUP / M_SUN);
  return (
    28.4329 *
    mpJup *
    sini *
    (msSun + mpSun) ** (-2 / 3) *
    (periodDays / 365.25) ** (-1 / 3) /
    Math.sqrt(1 - e * e)
  );
}
/** Invert K -> minimum planet mass M sin i (M_jup). */
export function minMassFromK(K: number, msSun: number, periodDays: number, e = 0): number {
  let mp = (K * Math.sqrt(1 - e * e) * (periodDays / 365.25) ** (1 / 3) * msSun ** (2 / 3)) / 28.4329;
  for (let i = 0; i < 6; i++) {
    const mpSun = mp * (M_JUP / M_SUN);
    mp = (K * Math.sqrt(1 - e * e) * (periodDays / 365.25) ** (1 / 3) * (msSun + mpSun) ** (2 / 3)) / 28.4329;
  }
  return mp;
}
/** Astrometric wobble of the star (milliarcsec). Mp in M_jup, Ms in M_sun, a in AU, d in pc. */
export const astrometricSignatureMas = (mpJup: number, msSun: number, aAU: number, dPc: number) =>
  ((mpJup * (M_JUP / M_SUN)) / msSun) * (aAU / dPc) * 1000;
/** Microlensing Einstein angle (mas); lens mass M_sun, distances kpc. */
export const einsteinAngleMas = (mSun: number, dLensKpc: number, dSourceKpc: number) =>
  Math.sqrt(8.144 * mSun * (1 / dLensKpc - 1 / dSourceKpc));
/** Point-lens magnification for impact parameter u (in Einstein radii). */
export const microlensMagnification = (u: number) => (u * u + 2) / (Math.abs(u) * Math.sqrt(u * u + 4));
/** Planet/star contrast in reflected light: albedo * (Rp/a)^2 / 4-ish (phase 1 order-of-magnitude). */
export const reflectedContrast = (rpM: number, aM: number, albedo = 0.3) => albedo * (rpM / aM) ** 2;

// ---------- Binaries ----------
/** Total mass (M_sun) from angular semi-major axis (arcsec), parallax (arcsec), period (yr). */
export const binaryTotalMass = (aArcsec: number, parallaxArcsec: number, periodYr: number) =>
  (aArcsec / parallaxArcsec) ** 3 / periodYr ** 2;
/** Individual masses from the semi-axes of each star around the centre of mass. */
export function binaryMasses(total: number, a1: number, a2: number): [number, number] {
  return [(total * a2) / (a1 + a2), (total * a1) / (a1 + a2)];
}

// ---------- Resolution ----------
/** Rayleigh diffraction limit (radians) for aperture or interferometer baseline D. */
export const diffractionLimitRad = (lambdaM: number, dM: number) => (1.22 * lambdaM) / dM;
export const radToArcsec = (r: number) => r / ARCSEC;
export const arcsecToRad = (a: number) => a * ARCSEC;

// ---------- Gravitational waves ----------
export const chirpMass = (m1: number, m2: number) => (m1 * m2) ** 0.6 / (m1 + m2) ** 0.2;
const T_SUN_S = (G * M_SUN) / C ** 3; // 4.925e-6 s
/** Time to coalescence (s) at gravitational-wave frequency f (Hz) for chirp mass Mc (M_sun), leading order. */
export const timeToMerger = (fHz: number, mc: number) =>
  (5 / 256) * (Math.PI * fHz) ** (-8 / 3) * (mc * T_SUN_S) ** (-5 / 3);
/** GW frequency (Hz) a time tau (s) before merger. */
export const gwFrequency = (tau: number, mc: number) =>
  (1 / Math.PI) * (5 / (256 * tau)) ** (3 / 8) * (mc * T_SUN_S) ** (-5 / 8);
/** GW frequency at the innermost stable circular orbit (Hz), total mass M_sun. */
export const fIsco = (mTotal: number) => 1 / (6 ** 1.5 * Math.PI * mTotal * T_SUN_S);
export const schwarzschildRadiusKm = (mSun: number) => (2 * G * mSun * M_SUN) / C ** 2 / 1000;

/**
 * Chirp waveform (schematic, Newtonian inspiral + ringdown stub). Returns {t, f, h} arrays,
 * h normalised so the final peak is 1. Not a numerical-relativity waveform.
 */
export function chirpWaveform(m1: number, m2: number, fStart: number, n: number) {
  const mc = chirpMass(m1, m2);
  const fEnd = fIsco(m1 + m2) * 1.6;
  const tau0 = timeToMerger(fStart, mc);
  const tau1 = Math.max(timeToMerger(fEnd, mc), 1e-4);
  const t = new Float32Array(n);
  const f = new Float32Array(n);
  const h = new Float32Array(n);
  const dt = (tau0 - tau1) / (n - 1);
  let phase = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const tau = tau0 - i * dt;
    const fi = gwFrequency(tau, mc);
    t[i] = i * dt;
    f[i] = fi;
    phase += 2 * Math.PI * fi * dt;
    h[i] = fi ** (2 / 3) * Math.cos(phase);
    peak = Math.max(peak, Math.abs(h[i]));
  }
  for (let i = 0; i < n; i++) h[i] /= peak || 1;
  return { t, f, h, mc, duration: tau0 - tau1, fEnd };
}

// ---------- Utilities ----------
/** Deterministic PRNG for missions. */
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
export function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}
/** Format a number with sensible precision. */
export function fmt(x: number, digits = 3): string {
  if (!isFinite(x)) return "—";
  const a = Math.abs(x);
  if (a === 0) return "0";
  if (a >= 1e6 || a < 1e-3) return x.toExponential(Math.max(0, digits - 1));
  return Number(x.toPrecision(digits)).toString();
}
export function fmtDistance(pc: number): string {
  const ly = pc * 3.26156;
  if (pc < 1000) return `${fmt(pc)} pc (${fmt(ly)} ly)`;
  if (pc < 1e6) return `${fmt(pc / 1000)} kpc (${fmt(ly / 1000)} kly)`;
  if (pc < 1e9) return `${fmt(pc / 1e6)} Mpc (${fmt(ly / 1e6)} Mly)`;
  return `${fmt(pc / 1e9)} Gpc (${fmt(ly / 1e9)} Gly)`;
}

// ---------- Optics ----------
/** Bessel J1 (Numerical Recipes rational approximation, |error| < 1e-7). */
export function besselJ1(x: number): number {
  const ax = Math.abs(x);
  if (ax < 8) {
    const y = x * x;
    const a1 = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.4826 + y * -30.16036606)))));
    const a2 = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y))));
    return a1 / a2;
  }
  const z = 8 / ax;
  const y = z * z;
  const xx = ax - 2.356194491;
  const a1 = 1 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * -0.240337019e-6)));
  const a2 = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  const ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * a1 - z * Math.sin(xx) * a2);
  return x < 0 ? -ans : ans;
}
/** Airy pattern intensity (peak 1) for a circular aperture; x = pi D theta / lambda. */
export const airy = (x: number) => (Math.abs(x) < 1e-6 ? 1 : (2 * besselJ1(x) / x) ** 2);
