// Mission definitions and pure progress logic for the astro scene. Missions live inside the scene
// (not the main engine's Level system) because they are driven by scene state, not by the N-body engine.
import { buildTrack, makesIron, CARBON_IGNITION_WD, FLARE_PROB, mulberry32, type MagClass, type PhaseId } from "./physics.ts";

export type MissionId = "astro:hr-walk" | "astro:make-iron" | "astro:chandrasekhar" | "astro:predict-flare";

export type MissionDef = { id: MissionId; title: string; brief: string; tab: "hr" | "fusion" | "limits" | "sun"; hint: string };

export const MISSIONS: MissionDef[] = [
  { id: "astro:hr-walk", title: "Walk across the HR diagram", brief: "Follow a Sun-like star (under 2 solar masses) through the main sequence, red giant branch, horizontal branch, AGB and into a white dwarf.", tab: "hr", hint: "Pick the G star and press Play, or drag the age slider through every phase." },
  { id: "astro:make-iron", title: "Make iron", brief: "Pick a star massive enough to burn hydrogen, helium, carbon, neon, oxygen and silicon in turn, and build an iron core.", tab: "fusion", hint: "Light stars stall at helium or carbon. Try a mass above ~10 solar masses, then ignite each stage." },
  { id: "astro:chandrasekhar", title: "Cross the Chandrasekhar limit", brief: "Feed a 1.0 solar-mass white dwarf from its companion until it reaches the limit and detonates as a Type Ia supernova.", tab: "limits", hint: "Use the Accrete button on the white-dwarf lab and watch the radius shrink." },
  { id: "astro:predict-flare", title: "Predict a flare", brief: "Look at five active regions, call the largest flare class each will produce in the next 24 hours, then reveal. Get 3 of 5 right.", tab: "sun", hint: "Complex magnetic classes (beta-gamma-delta) and big areas flare most." },
];

export type MissionState = {
  hrPhases: PhaseId[];
  hrMass: number;
  ironMass: number;
  ironStage: number; // number of stages ignited
  wdMass: number;
  wdExploded: boolean;
  flareCorrect: number;
  flareAnswered: number;
  done: Partial<Record<MissionId, boolean>>;
};

export const initialMissionState = (): MissionState => ({ hrPhases: [], hrMass: 1, ironMass: 1, ironStage: 0, wdMass: 1.0, wdExploded: false, flareCorrect: 0, flareAnswered: 0, done: {} });

export const HR_REQUIRED: PhaseId[] = ["ms", "rgb", "hb", "agb", "wd"];

export function hrWalkComplete(visited: PhaseId[], mass: number): boolean {
  if (mass > 2) return false;
  return HR_REQUIRED.every((p) => visited.includes(p));
}
export function ironComplete(mass: number, stagesIgnited: number): boolean {
  return makesIron(mass) && stagesIgnited >= 6;
}
export function chandraComplete(mass: number, exploded: boolean): boolean {
  return exploded && mass >= CARBON_IGNITION_WD;
}
export function flareComplete(correct: number, answered: number): boolean {
  return answered >= 5 && correct >= 3;
}

export function evaluateMissions(s: MissionState): Partial<Record<MissionId, boolean>> {
  return {
    "astro:hr-walk": s.done["astro:hr-walk"] || hrWalkComplete(s.hrPhases, s.hrMass),
    "astro:make-iron": s.done["astro:make-iron"] || ironComplete(s.ironMass, s.ironStage),
    "astro:chandrasekhar": s.done["astro:chandrasekhar"] || chandraComplete(s.wdMass, s.wdExploded),
    "astro:predict-flare": s.done["astro:predict-flare"] || flareComplete(s.flareCorrect, s.flareAnswered),
  };
}

// ---- flare prediction game (seeded, deterministic) ----
export type ActiveRegion = { id: number; noaa: number; mag: MagClass; areaMsh: number; spots: number; lat: number; lon: number; outcome: "none" | "C" | "M" | "X" };
const MAGS: MagClass[] = ["alpha", "beta", "beta-gamma", "beta-gamma-delta"];
export function flareRank(c: "none" | "C" | "M" | "X"): number {
  return c === "none" ? 0 : c === "C" ? 1 : c === "M" ? 2 : 3;
}
/** Probability of the largest flare in 24 h being at least class c, for a region (percent, area-scaled). Approximate climatology. */
export function flareProbability(mag: MagClass, areaMsh: number, c: "C" | "M" | "X"): number {
  const base = FLARE_PROB[mag][c];
  const scale = 0.6 + Math.min(1.4, areaMsh / 400);
  return Math.min(99, base * scale);
}
export function generateRegions(seed: number, n = 5): ActiveRegion[] {
  const rnd = mulberry32(seed);
  const out: ActiveRegion[] = [];
  for (let i = 0; i < n; i++) {
    const mag = MAGS[Math.min(3, Math.floor(Math.pow(rnd(), 1.4) * 4))];
    const areaMsh = Math.round(40 + rnd() * 700 * (1 + MAGS.indexOf(mag) * 0.3));
    const pC = flareProbability(mag, areaMsh, "C") / 100, pM = flareProbability(mag, areaMsh, "M") / 100, pX = flareProbability(mag, areaMsh, "X") / 100;
    const u = rnd();
    const outcome: ActiveRegion["outcome"] = u < pX ? "X" : u < pM ? "M" : u < pC ? "C" : "none";
    out.push({ id: i, noaa: 13900 + Math.floor(rnd() * 99) * 3 + i, mag, areaMsh, spots: 2 + Math.floor(rnd() * 14) + MAGS.indexOf(mag) * 3, lat: Math.round((rnd() - 0.5) * 50), lon: Math.round((rnd() - 0.5) * 140), outcome });
  }
  return out;
}
/** A guess scores if it matches the outcome, or is within one class only for a "none/C" call (forecasters are lenient on the faintest classes). */
export function scoreGuess(guess: "none" | "C" | "M" | "X", outcome: "none" | "C" | "M" | "X"): boolean {
  if (guess === outcome) return true;
  return (guess === "none" && outcome === "C") || (guess === "C" && outcome === "none");
}
/** Best-guess heuristic a forecaster would use: the class whose exceedance probability is >= 50% (otherwise none). */
export function bestGuess(r: ActiveRegion): "none" | "C" | "M" | "X" {
  if (flareProbability(r.mag, r.areaMsh, "X") >= 50) return "X";
  if (flareProbability(r.mag, r.areaMsh, "M") >= 50) return "M";
  if (flareProbability(r.mag, r.areaMsh, "C") >= 50) return "C";
  return "none";
}
void buildTrack;

/** Accept only known, explicitly completed missions from browser storage. */
export function readMissionProgress(raw: string | null): Record<string, boolean> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const stored = value as Record<string, unknown>;
    return Object.fromEntries(MISSIONS.filter((m) => stored[m.id] === true).map((m) => [m.id, true]));
  } catch { return {}; }
}
