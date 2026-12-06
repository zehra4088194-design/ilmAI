// Flat LambdaCDM background cosmology (Planck 2018-like). Pure functions, no DOM.
// Values: H0 67.4 km/s/Mpc, Omega_m 0.315, radiation 9.2e-5 (photons + neutrinos), Lambda = rest.
export const C_KM_S = 299792.458;
export const H0 = 67.4;
export const OM = 0.315;
export const OR = 9.2e-5;
export const OL = 1 - OM - OR;
export const SEC_PER_YR = 3.15576e7;
export const SEC_PER_GYR = SEC_PER_YR * 1e9;
export const MPC_KM = 3.0856775814914e19;
export const MLY_PER_MPC = 3.26156;
export const M_PER_LY = 9.4607e15;
export const H0_PER_S = H0 / MPC_KM;
/** c/H0 in Gly (the "Hubble radius"). */
export const HUBBLE_RADIUS_GLY = C_KM_S / H0 / 1000 * MLY_PER_MPC;
/** Radius of the observable universe today (particle horizon), Gly. Approximate. */
export const OBSERVABLE_RADIUS_GLY = 46.5;
/** Comoving distance to the surface of last scattering, Gly. Approximate. */
export const CMB_DISTANCE_GLY = 45.2;
/** Comoving cosmic event horizon, Gly (signals sent today never reach beyond this). Approximate. */
export const EVENT_HORIZON_GLY = 16.0;
export const T0_CMB = 2.7255;
export const AGE_TODAY_GYR = 13.8;

export const E = (a: number) => Math.sqrt(OR / (a * a * a * a) + OM / (a * a * a) + OL);

// t(a) table, integrated in ln a. Radiation-era closed form seeds the first node.
const LN_A0 = Math.log(1e-30);
const LN_A1 = Math.log(1e4);
const N = 3200;
const DLN = (LN_A1 - LN_A0) / (N - 1);
const lnAs = new Float64Array(N);
const ts = new Float64Array(N); // seconds
const lnTs = new Float64Array(N);
(() => {
  const a0 = Math.exp(LN_A0);
  let t = (a0 * a0) / (2 * Math.sqrt(OR) * H0_PER_S);
  for (let i = 0; i < N; i++) {
    lnAs[i] = LN_A0 + i * DLN;
    if (i > 0) {
      const e0 = E(Math.exp(lnAs[i - 1]));
      const e1 = E(Math.exp(lnAs[i]));
      t += (0.5 * (1 / e0 + 1 / e1) * DLN) / H0_PER_S;
    }
    ts[i] = t;
    lnTs[i] = Math.log(t);
  }
})();

export const T_INFLATION_START = 1e-36;
export const T_INFLATION_END = 1e-32;
/** Illustrative: inflation is modelled as exactly 60 e-folds (a common lower bound). SPECULATIVE. */
export const INFLATION_EFOLDS = 60;

function tableLnA(tSec: number): number {
  const lt = Math.log(tSec);
  if (lt <= lnTs[0]) return lnAs[0] + 0.5 * (lt - lnTs[0]);
  if (lt >= lnTs[N - 1]) return lnAs[N - 1] + Math.sqrt(OL) * H0_PER_S * (tSec - ts[N - 1]);
  let lo = 0;
  let hi = N - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lnTs[mid] > lt) hi = mid;
    else lo = mid;
  }
  const f = (lt - lnTs[lo]) / (lnTs[hi] - lnTs[lo]);
  return lnAs[lo] + f * (lnAs[hi] - lnAs[lo]);
}

const LN_A_END_INFL = tableLnA(T_INFLATION_END);

/** Natural log of the scale factor a(t) (a=1 today) for cosmic time t in seconds. Valid for any t > 0. */
export function lnScaleFactor(tSec: number): number {
  if (tSec <= T_INFLATION_START) return LN_A_END_INFL - INFLATION_EFOLDS;
  if (tSec < T_INFLATION_END) {
    const f = (tSec - T_INFLATION_START) / (T_INFLATION_END - T_INFLATION_START);
    return LN_A_END_INFL - INFLATION_EFOLDS * (1 - f);
  }
  return tableLnA(tSec);
}

export const scaleFactor = (tSec: number) => Math.exp(lnScaleFactor(tSec));

/** Cosmic time (seconds) at scale factor a, from the table. a in [1e-30, 1e4]. */
export function timeAtScaleFactor(a: number): number {
  const l = Math.log(a);
  const f = (l - LN_A0) / DLN;
  const i = Math.max(0, Math.min(N - 2, Math.floor(f)));
  const u = f - i;
  return ts[i] + u * (ts[i + 1] - ts[i]);
}

export const redshiftAtTime = (tSec: number) => Math.exp(-lnScaleFactor(tSec)) - 1;
export const ageAtRedshiftSec = (z: number) => timeAtScaleFactor(1 / (1 + z));
export const ageNowSec = () => timeAtScaleFactor(1);

/** CMB temperature at cosmic time t (K). Null before reheating (inflation), where it is not defined. */
export function temperatureK(tSec: number): number | null {
  if (tSec < T_INFLATION_END) return null;
  return T0_CMB / scaleFactor(tSec);
}

/** Line-of-sight comoving distance to redshift z in Gly (Simpson integration). */
export function comovingDistanceGly(z: number): number {
  const n = 2000;
  const h = z / n;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const zz = i * h;
    const a = 1 / (1 + zz);
    const w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2;
    s += w / E(a);
  }
  return (s * h) / 3 * HUBBLE_RADIUS_GLY;
}

/** Hubble-law recession speed (km/s) at a proper distance in Mly. Meaningless inside bound systems. */
export const recessionKmS = (distMly: number) => H0 * (distMly / MLY_PER_MPC);
/** Distance (Mly) at which the Hubble-law recession speed equals c. */
export const HUBBLE_RADIUS_MLY = HUBBLE_RADIUS_GLY * 1000;

/** Redshift where expansion starts accelerating (q=0) and where Lambda overtakes matter. */
export const Z_ACCEL = Math.cbrt((2 * OL) / OM) - 1;
export const Z_LAMBDA_EQ = Math.cbrt(OL / OM) - 1;
export const Z_MATTER_RAD_EQ = OM / OR - 1;

/** Matter-only comparison universe (Einstein-de Sitter, a ~ t^(2/3)), normalised to the same present age. */
export function scaleFactorNoLambda(tSec: number): number {
  return Math.pow(tSec / ageNowSec(), 2 / 3);
}

/** Log10 of the proper radius (metres) of the region that is today's observable universe, at time t. */
export function log10ObservableRegionMetres(tSec: number): number {
  const rToday = OBSERVABLE_RADIUS_GLY * 1e9 * M_PER_LY;
  return Math.log10(rToday) + lnScaleFactor(tSec) / Math.LN10;
}

// ---- formatting ----
const sup = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export function pow10(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  return "10" + (n < 0 ? "⁻" : "") + [...s].map((c) => sup[+c]).join("");
}

/** Human-readable cosmic time from seconds. */
export function fmtTime(tSec: number): string {
  if (tSec < 1e-3) return `${pow10(Math.round(Math.log10(tSec)))} s`;
  if (tSec < 120) return `${tSec < 10 ? tSec.toFixed(2) : tSec.toFixed(0)} s`;
  if (tSec < 3600 * 3) return `${(tSec / 60).toFixed(0)} min`;
  const yr = tSec / SEC_PER_YR;
  if (yr < 1e3) return `${yr.toFixed(0)} yr`;
  if (yr < 1e6) return `${(yr / 1e3).toFixed(yr < 1e4 ? 1 : 0)} thousand yr`;
  if (yr < 1e9) return `${(yr / 1e6).toFixed(yr < 1e7 ? 1 : 0)} million yr`;
  if (yr < 1e12) return `${(yr / 1e9).toFixed(yr < 2e10 ? 2 : 0)} billion yr`;
  return `${pow10(Math.round(Math.log10(yr)))} yr`;
}

export function fmtDistLy(ly: number): string {
  if (ly < 1e3) return `${ly.toFixed(0)} ly`;
  if (ly < 1e6) return `${(ly / 1e3).toPrecision(ly < 1e4 ? 2 : 3)} kly`;
  if (ly < 1e9) return `${(ly / 1e6).toPrecision(ly < 1e7 ? 2 : 3)} Mly`;
  return `${(ly / 1e9).toPrecision(3)} Gly`;
}
