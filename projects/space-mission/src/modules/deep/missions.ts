import { SYSTEMS } from "./data/systems.ts";
import { habitability } from "./habitability.ts";
import { hzStatus, insolation, equilibriumTempK, planetLockYears, keplerPeriodDays, type HzStatus } from "./physics.ts";

/** Rules for the scene-based missions. Pure, so they are unit-tested. */

// ---------------------------------------------------------------- Build TRAPPIST-1
/** Neighbour period ratios of the real system: c/b, d/c, e/d, f/e, g/f, h/g. */
export const TRAPPIST_CHAIN: ReadonlyArray<readonly [number, number]> = [
  [8, 5],
  [5, 3],
  [3, 2],
  [3, 2],
  [4, 3],
  [3, 2],
];
export const TRAPPIST_TOLERANCE_PCT = 1.5;
export const TRAPPIST_LETTERS = ["b", "c", "d", "e", "f", "g", "h"] as const;
export const TRAPPIST_B_PERIOD = 1.510826;

export type TrappistCheck = {
  periods: number[];
  /** Percent error of each neighbour ratio from the target resonance. */
  errorsPct: number[];
  locked: boolean[];
  solved: boolean;
};

/** Periods from b outward given the six neighbour ratios chosen by the player. */
export function periodsFromRatios(ratios: readonly number[], bPeriod = TRAPPIST_B_PERIOD): number[] {
  const out = [bPeriod];
  for (const r of ratios) out.push(out[out.length - 1]! * r);
  return out;
}

export function checkTrappist(ratios: readonly number[]): TrappistCheck {
  const periods = periodsFromRatios(ratios);
  const errorsPct = ratios.map((r, i) => {
    const [p, q] = TRAPPIST_CHAIN[i]!;
    const target = p / q;
    return (Math.abs(r - target) / target) * 100;
  });
  const locked = errorsPct.map((e) => e <= TRAPPIST_TOLERANCE_PCT);
  return { periods, errorsPct, locked, solved: locked.length === TRAPPIST_CHAIN.length && locked.every(Boolean) };
}

/** The ratios of the real system, computed from the catalogue (used for tests and hints). */
export function realTrappistRatios(): number[] {
  const ps = SYSTEMS.find((s) => s.id === "trappist1")!.planets;
  return ps.slice(1).map((p, i) => p.periodDays / ps[i]!.periodDays);
}

// ---------------------------------------------------------------- Find a habitable orbit
export type HabTarget = { id: string; name: string; teffK: number; lumSolar: number; massSolar: number; blurb: string };

export const HAB_TARGETS: HabTarget[] = [
  { id: "sun", name: "A Sun-like star", teffK: 5772, lumSolar: 1, massSolar: 1, blurb: "Our own case: Earth sits near the middle of the zone." },
  { id: "k", name: "An orange K dwarf", teffK: 4500, lumSolar: 0.2, massSolar: 0.7, blurb: "Dimmer and cooler, so the zone moves in. K dwarfs live tens of billions of years." },
  { id: "f", name: "A hot white F star", teffK: 6700, lumSolar: 4, massSolar: 1.4, blurb: "Brighter, so the zone sits farther out. Lifetime is a few billion years." },
  { id: "m", name: "A red dwarf like Proxima", teffK: 3042, lumSolar: 0.00155, massSolar: 0.122, blurb: "The zone hugs the star, inside Mercury's orbit scale. Tides lock the planet." },
  { id: "t1", name: "An ultracool dwarf like TRAPPIST-1", teffK: 2566, lumSolar: 0.000553, massSolar: 0.0898, blurb: "A tiny dim star: the whole zone is a few hundredths of an AU." },
];

export type HabOrbitCheck = {
  status: HzStatus;
  ok: boolean;
  fluxS: number;
  teqK: number;
  periodDays: number;
  lockYears: number;
  locked: boolean;
  score: number;
};

/** Evaluate an Earth-like planet (1 M⊕, 1 R⊕) at distance a (AU) from the target. Success = inside the conservative zone. */
export function checkHabOrbit(t: HabTarget, aAU: number): HabOrbitCheck {
  const status = hzStatus(t.lumSolar, t.teffK, aAU);
  const lockYears = planetLockYears(aAU, t.massSolar, 1, 1);
  const hab = habitability({ hostKind: "main-sequence", teffK: t.teffK, lumSolar: t.lumSolar, aAU, radiusEarth: 1, massEarth: 1 });
  return {
    status,
    ok: status === "conservative",
    fluxS: insolation(t.lumSolar, aAU),
    teqK: equilibriumTempK(t.lumSolar, aAU),
    periodDays: keplerPeriodDays(t.massSolar, aAU),
    lockYears,
    locked: lockYears < 4.6e9,
    score: hab.score,
  };
}
