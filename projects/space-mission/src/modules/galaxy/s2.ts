import { LY_PER_AU, SGRA_MASS } from "./constants.ts";

/** S2 (S0-2): elements from the GRAVITY / Keck-VLT literature (rounded). a follows from Kepler's third law for the black hole mass. */
export const S2 = {
  e: 0.88,
  periodYr: 16.05,
  periAU: 0,
  aAU: 0,
  aLy: 0,
  /** Sky orientation of the long axis in the picture (arbitrary; the real orbit is inclined ~134 deg). */
  rotation: (35 * Math.PI) / 180,
  lastPericentre: 2018.38,
  periSpeedKms: 0,
};
S2.aAU = Math.cbrt(SGRA_MASS * S2.periodYr * S2.periodYr);
S2.periAU = S2.aAU * (1 - S2.e);
S2.aLy = S2.aAU * LY_PER_AU;
{
  const GM = 1.32712e11 * SGRA_MASS; // km^3/s^2
  const aKm = S2.aAU * 1.495979e8;
  S2.periSpeedKms = Math.sqrt((GM / aKm) * ((1 + S2.e) / (1 - S2.e)));
}

/** Solve Kepler's equation M = E - e sin E. */
export function solveKepler(M: number, e: number): number {
  M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 40; i++) {
    const f = E - e * Math.sin(E) - M;
    const d = f / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}
/** Position (ly, relative to Sgr A*) and distance (AU) of S2 at time t (years since pericentre). */
export function s2At(tYr: number): { x: number; y: number; rAU: number } {
  const M = (2 * Math.PI * tYr) / S2.periodYr;
  const E = solveKepler(M, S2.e);
  const a = S2.aLy;
  const xo = a * (Math.cos(E) - S2.e);
  const yo = a * Math.sqrt(1 - S2.e * S2.e) * Math.sin(E);
  const c = Math.cos(S2.rotation);
  const s = Math.sin(S2.rotation);
  return { x: xo * c - yo * s, y: xo * s + yo * c, rAU: S2.aAU * (1 - S2.e * Math.cos(E)) };
}
