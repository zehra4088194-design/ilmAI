import { YEAR, AGE_UNIVERSE_S, evaporationTime, cmbCrossoverMass, hawkingTemperature, T_CMB } from "./physics.ts";
import { CLAIMS, DM_SCENARIOS } from "./data.ts";

export type HawkingStage = { id: string; title: string; brief: string; target: number; window: number };
/** "Evaporate a black hole": choose a mass so that tau lands in [target/window, target]. */
export const HAWKING_STAGES: HawkingStage[] = [
  { id: "extreme:hawking-1", title: "Within the age of the universe", brief: "Pick a mass whose lifetime is under 13.8 billion years, but at least 10 million years.", target: AGE_UNIVERSE_S, window: 1380 },
  { id: "extreme:hawking-2", title: "Within a year", brief: "Evaporate it in under one year, but not in less than a few days.", target: YEAR, window: 100 },
  { id: "extreme:hawking-3", title: "Within a second", brief: "Evaporate it in under one second, but not in less than ten milliseconds.", target: 1, window: 100 },
];

export type HawkingResult = { ok: boolean; tau: number; reason: string };
export function hawkingMission(stage: HawkingStage, massKg: number): HawkingResult {
  const tau = evaporationTime(massKg);
  const growing = hawkingTemperature(massKg) < T_CMB;
  if (growing) return { ok: false, tau, reason: "Colder than the CMB: today this hole absorbs more than it emits and grows. Choose a lighter one." };
  if (tau > stage.target) return { ok: false, tau, reason: "Too heavy: it would outlive the target. Lighter holes evaporate faster (τ ∝ M³)." };
  if (tau < stage.target / stage.window) return { ok: false, tau, reason: "Too light: it evaporates almost instantly. Aim closer to the target time." };
  return { ok: true, tau, reason: "Evaporated within the window." };
}
export const crossoverMass = () => cmbCrossoverMass();

export function gradeDmScenario(id: string, pick: string): boolean {
  return DM_SCENARIOS.find((s) => s.id === id)?.answer === pick;
}
/** answers: claim id -> player's guess (true = speculative). Returns number correct. */
export function gradeSpot(answers: Record<string, boolean>): { correct: number; total: number } {
  let correct = 0;
  for (const c of CLAIMS) if (answers[c.id] === c.speculative) correct++;
  return { correct, total: CLAIMS.length };
}
