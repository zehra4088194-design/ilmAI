/**
 * Planet-disc interaction toy: a single planet in a gas disc around a 1 M☉ star.
 * Units: AU, years, M☉. Disc is a minimum-mass-solar-nebula-like power law that decays exponentially.
 * Type I (no gap) from Tanaka et al. (2002); gap criterion from Crida et al. (2006); Type II drifts with
 * the viscous flow. The inner disc edge (magnetospheric cavity) parks the planet. TOY MODEL: real migration
 * is far more complicated and timescales here are compressed for the animation.
 */

export const MMSN_SIGMA1 = 1.91e-4; // M☉/AU² at 1 AU (1700 g/cm²)
export const R_INNER = 0.05;
export const MJ = 9.543e-4; // M☉ per Jupiter mass

export type DiscParams = {
  /** Disc mass relative to the minimum-mass solar nebula. */
  discMass: number;
  /** Viscosity alpha. */
  alpha: number;
  /** Disc e-folding lifetime, Myr. */
  lifetimeMyr: number;
  starMass: number;
};

export type MigState = {
  a: number;
  mass: number; // M☉
  tYr: number;
  mode: "I" | "II" | "parked" | "stalled";
  gap: number; // Crida P parameter (<1 opens a gap)
  startA: number;
};

export const defaultDisc = (): DiscParams => ({ discMass: 1, alpha: 1e-3, lifetimeMyr: 3, starMass: 1 });

/** Disc surface density (M☉/AU²) at radius a (AU) and time t (years). */
export function sigma(a: number, t: number, p: DiscParams): number {
  return MMSN_SIGMA1 * p.discMass * Math.pow(a, -1.5) * Math.exp(-t / (p.lifetimeMyr * 1e6)) * (a < R_INNER * 1.2 ? Math.max(0, (a - R_INNER) / (R_INNER * 0.2)) : 1);
}

/** Aspect ratio H/r (flared disc). */
export const aspect = (a: number): number => 0.033 * Math.pow(a, 0.25);
const omega = (a: number, m: number): number => (2 * Math.PI * Math.sqrt(m)) / Math.pow(a, 1.5);

/** Crida et al. (2006) gap parameter: gap opens when P <= 1. */
export function gapParameter(a: number, qMass: number, p: DiscParams): number {
  const q = qMass / p.starMass;
  const h = aspect(a);
  return (0.75 * h) / Math.cbrt(q / 3) + (50 * p.alpha * h * h) / q;
}

/** da/dt in AU/yr (negative = inward). Returns also the mode. */
export function migrationRate(a: number, planetMass: number, t: number, p: DiscParams): { rate: number; mode: "I" | "II"; gap: number } {
  const gap = gapParameter(a, planetMass, p);
  const h = aspect(a);
  const om = omega(a, p.starMass);
  const sg = sigma(a, t, p);
  if (gap > 1) {
    const q = planetMass / p.starMass;
    const beta = 1.5;
    const tauI = (1 / (2.7 + 1.1 * beta)) * (1 / q) * (p.starMass / Math.max(sg * a * a, 1e-30)) * h * h / om;
    return { rate: (-2 * a) / tauI, mode: "I", gap };
  }
  const nu = p.alpha * h * h * a * a * om;
  const lock = 1 + planetMass / Math.max(4 * Math.PI * sg * a * a, 1e-30);
  return { rate: (-1.5 * nu) / a / lock, mode: "II", gap };
}

export function createMig(startA: number, planetMassJup: number): MigState {
  return { a: startA, mass: planetMassJup * MJ, tYr: 0, mode: "I", gap: 1, startA };
}

/** Advance by dtYr years using adaptive sub-steps. Returns the state. */
export function stepMig(s: MigState, p: DiscParams, dtYr: number): MigState {
  if (!Number.isFinite(dtYr) || dtYr <= 0 || s.mode === "parked" || s.mode === "stalled") return s;
  let left = dtYr;
  let guard = 0;
  while (left > 1e-9 && guard++ < 400) {
    const { rate, mode, gap } = migrationRate(s.a, s.mass, s.tYr, p);
    s.mode = mode;
    s.gap = gap;
    // The gas is "gone" once ~97% has dispersed (3.5 e-folds). Real discs are mostly cleared within a few Myr.
    const discLeft = Math.exp(-s.tYr / (p.lifetimeMyr * 1e6));
    if (s.a > R_INNER * 2 && (discLeft < 0.03 || Math.abs(rate) < 1e-12)) {
      s.mode = "stalled";
      return s;
    }
    const dt = Math.min(left, Math.max(1, (0.02 * s.a) / Math.abs(rate)));
    s.a += rate * dt;
    s.tYr += dt;
    left -= dt;
    if (s.a <= R_INNER * 1.05) {
      s.a = R_INNER;
      s.mode = "parked";
      return s;
    }
  }
  return s;
}

/** Run a whole migration to completion (disc gone or planet parked). Returns final a and elapsed Myr. Deterministic; used by tests and the UI "predict". */
export function runMigration(startA: number, planetMassJup: number, p: DiscParams): MigState {
  const s = createMig(startA, planetMassJup);
  const horizon = p.lifetimeMyr * 1e6 * 8;
  const chunk = 5000;
  while (s.tYr < horizon && s.mode !== "parked" && s.mode !== "stalled") stepMig(s, p, chunk);
  return s;
}

export const periodDaysAt = (a: number, starMass = 1): number => Math.sqrt((a * a * a) / starMass) * 365.25;

/** Gap half-width in AU for display (about 2.5 Hill radii when a gap opens; scaled down in shallow gaps). */
export function gapHalfWidth(a: number, planetMass: number, starMass = 1): number {
  const rh = a * Math.cbrt(planetMass / (3 * starMass));
  return 2.5 * rh;
}
