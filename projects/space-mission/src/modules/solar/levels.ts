// Levels for the main sandbox. The five full missions run in the Solar System scene (missions.ts);
// these two map cleanly onto the built-in goal types so the main level list can offer them too.
import type { Level } from "../../lib/sim/levels.ts";
import { MISSIONS } from "./missions.ts";

export const LEVELS: Level[] = [
  {
    id: "solar:slingshot",
    title: "Solar: Jupiter slingshot",
    brief: "Real Solar System with Earth and Jupiter. Throw a probe so Jupiter's gravity flings it clear of the whole Solar System (past 2,600 px).",
    goal: { type: "escape", distance: 2600 },
    setup(engine) { MISSIONS[2]!.setup(engine); },
  },
  {
    id: "solar:stable",
    title: "Solar: keep it stable",
    brief: "A rogue planet is diving into the Solar System. Grab it and fling it away: keep the five inner worlds in orbit for 60 seconds.",
    goal: { type: "orbit", count: 5, seconds: 60 },
    setup(engine) { MISSIONS[3]!.setup(engine); },
  },
];
