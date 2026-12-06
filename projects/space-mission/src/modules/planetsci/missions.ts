// planetsci: the four missions as pure functions so they can be unit tested. UI lives in components/modules/planetsci.
import { defence, type DefenceInput, marsClimate, type MarsInput, classifyClimate, absorbedFlux, solarFlux, RUNAWAY_LIMIT } from "./physics.ts";
import { lunations, nextEclipses } from "./eclipses.ts";

export type MissionId = "planetsci:stop-asteroid" | "planetsci:runaway" | "planetsci:eclipse" | "planetsci:warm-mars";
export type MissionInfo = { id: MissionId; title: string; brief: string; tab: string; hint: string };
export const MISSIONS: MissionInfo[] = [
  { id: "planetsci:stop-asteroid", title: "Stop the asteroid", tab: "defence", brief: "A 300 m stony asteroid will hit Earth in 10 years. Deflect it so it misses (shift the encounter by Earth's effective radius).", hint: "Defence tab. You need ~11 mm/s; more impactors, heavier craft, faster speed and the gravity tractor all add up. Beta is uncertain (2.5-4.5)." },
  { id: "planetsci:runaway", title: "Cause a runaway greenhouse", tab: "climate", brief: "Push Earth past the point where oceans can no longer radiate away the heat (about 280 W/m2 absorbed).", hint: "Climate tab. CO2 alone is not enough in this model; move the planet closer to the Sun or age the Sun forward." },
  { id: "planetsci:eclipse", title: "Predict the eclipse", tab: "moon", brief: "From the starting date shown, find the first new Moon that produces a total solar eclipse.", hint: "Moon tab. Eclipses need the new Moon close to a node (small node distance). Check each candidate." },
  { id: "planetsci:warm-mars", title: "Warm Mars", tab: "climate", brief: "Raise Mars's global mean temperature to 273 K or more while keeping at least 6.1 mbar of air (speculative toy model).", hint: "Climate tab, Terraform. Combine CO2, super-greenhouse gas and darker ice. Watch the 'accessible CO2' limit." },
];

export const stopAsteroidWins = (i: DefenceInput) => defence(i).deflected;

export function runawayWins(lum: number, distAU: number, tau: number, T: number) {
  const a = absorbedFlux(solarFlux(lum, distAU), 0.3);
  return a >= RUNAWAY_LIMIT || classifyClimate(T, a) === "runaway";
}

export function warmMarsWins(i: MarsInput) {
  return marsClimate(i).liquidWater;
}

/** Deterministic pseudo-random start date (2030-2070) for the eclipse mission so the answer is not a memory test. */
export function eclipseMissionStart(seed: number) {
  const y = 2030 + (Math.abs(Math.floor(seed)) % 40);
  const m = Math.abs(Math.floor(seed * 7)) % 12;
  return new Date(Date.UTC(y, m, 1));
}
/** Candidate new moons for the mission and the correct answer's index. */
export function eclipseMission(start: Date, count = 48) {
  const list = lunations(start, count);
  const target = nextEclipses(start, 1, "total solar")[0];
  const answer = list.findIndex((l) => l.eclipse && l.eclipse.kind === "total solar" && Math.abs(l.eclipse.jd - target.jd) < 1);
  return { list, answer, target };
}
