import type { Level } from "../../lib/sim/levels.ts";
import { spawnExoSystem } from "./spawn.ts";

/** Main-sandbox missions that use only the existing goal types. Scene-based missions live in the scenes. */
export const DEEP_LEVELS: Level[] = [
  {
    id: "deep:build-trappist-1",
    title: "Build TRAPPIST-1",
    brief: "TRAPPIST-1 has seven Earth-size worlds. Planet b is in place. Fling six more (Mote or Moon work best) into orbit and keep all seven for 12 seconds.",
    goal: { type: "orbit", count: 7, seconds: 12 },
    setup: (engine) => void spawnExoSystem(engine, "trappist1", 0, 0, 1),
  },
  {
    id: "deep:tatooine",
    title: "Two Suns",
    brief: "Kepler-16 is a pair of stars with a planet circling both. Keep the gas giant in orbit around the pair for 10 seconds. Add a world if you like.",
    goal: { type: "orbit", count: 1, seconds: 10 },
    setup: (engine) => void spawnExoSystem(engine, "kepler16", 0, 0),
  },
];
