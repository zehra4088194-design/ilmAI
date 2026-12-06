import { TAU } from "./constants.ts";

export type MissionId =
  "galaxy:find-sun" | "galaxy:orbit-sgra" | "galaxy:star-wave" | "galaxy:visit-orion";
export type MissionDef = {
  id: MissionId;
  title: string;
  short: string;
  goal: string;
  hint: string;
  done: string;
};
export const MISSIONS: MissionDef[] = [
  {
    id: "galaxy:find-sun",
    title: "Find the Sun",
    short: "Find the Sun",
    goal: "The “You are here” marker is hidden. Pan and zoom, then tap where you think the Sun is.",
    hint: "The Sun is about 26,000 light-years from the centre, in a small spur between two big arms. The dashed ring marks that distance.",
    done: "That's the Sun: about 26,000 ly from the centre, in the Orion Spur, between the Sagittarius and Perseus arms. It circles the galaxy about once every 225 million years.",
  },
  {
    id: "galaxy:orbit-sgra",
    title: "Orbit Sgr A*",
    short: "Orbit Sgr A*",
    goal: "Either fling a cluster so it makes one full lap of the centre inside 14,000 ly, or zoom right in and watch star S2 finish one 16-year orbit.",
    hint: "Zoom to the bulge, pick the Fling tool and drag backwards. The aim readout shows the circular speed there: match it and you get a round orbit. Or tap Sgr A* and use “Watch S2”.",
    done: "Orbit complete. Strictly, a cluster here circles the whole central mass; Sgr A* itself (4.3 million Suns) only dominates within a few light-years, where S2 orbits it.",
  },
  {
    id: "galaxy:star-wave",
    title: "Trigger a star-forming wave",
    short: "Star wave",
    goal: "Pick the Wave tool and tap the disc. The ripple should ignite 40 star-forming regions as it crosses the arms.",
    hint: "Tap near the Sun's distance or further in. Time must be running, so the Wave tool starts it for you. The ripple sweeps outward and lights up the arms behind it.",
    done: "Compressed gas collapses into stars. Real spiral arms are density waves: gas piles up as it enters an arm, so new stars and glowing HII regions trace the arms.",
  },
  {
    id: "galaxy:visit-orion",
    title: "Visit the Orion Nebula",
    short: "Orion Nebula",
    goal: "Find the Orion Nebula (about 1,300 ly from the Sun) and zoom in until the scale bar reads 20 ly or less.",
    hint: "Zoom to the Sun, then look about 1,300 ly toward the galactic anticentre side. Tap the Sun, then the Orion Nebula label; “Go there” flies you in.",
    done: "Welcome to Orion: a stellar nursery about 24 ly across with hundreds of young stars, including the four bright Trapezium stars at its heart.",
  },
];

/** Progress of the "visit" mission. scaleBarLy: current scale bar length; distLy: view centre to the nebula. */
export function orionProgress(
  scaleBarLy: number,
  distLy: number,
): { progress: number; done: boolean } {
  const zoomOk = scaleBarLy <= 20;
  const posOk = distLy <= 30;
  const pz = Math.max(0, Math.min(1, 1 - Math.log10(Math.max(scaleBarLy, 20) / 20) / 4));
  const pp = Math.max(0, Math.min(1, 1 - Math.log10(Math.max(distLy, 30) / 30) / 3.5));
  return { progress: zoomOk && posOk ? 1 : 0.5 * pz + 0.5 * pp, done: zoomOk && posOk };
}
/** Orbit mission from a flung cluster. */
export function orbitProgress(angAccum: number, rMax: number): { progress: number; done: boolean } {
  const laps = Math.min(1, Math.abs(angAccum) / TAU);
  const tight = rMax <= 14000;
  return { progress: tight ? laps : Math.min(laps, 0.3) * 0.5, done: tight && laps >= 1 };
}
export const S2_TARGET_YEARS = 16.05;
export const WAVE_TARGET = 40;
export const FIND_SUN_RADIUS_LY = 1200;
