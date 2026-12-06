import { Engine } from "../../lib/sim/engine.ts";
import type { Level } from "../../lib/sim/levels.ts";
import { levelPar, type Par } from "./ratings.ts";

const cache = new Map<string, Par>();

/**
 * Par for a level as it will be when played: builds the level once on a scratch engine to learn how many
 * worlds it hands you (the efficiency par depends on that). Cached per level id; never throws.
 */
export function previewPar(level: Level): Par {
  const hit = cache.get(level.id);
  if (hit) return hit;
  let rocks = 0;
  try {
    const engine = new Engine();
    level.setup(engine);
    rocks = engine.bodies.reduce((n, b) => (b.kind === "rock" ? n + 1 : n), 0);
  } catch {
    /* a setup that needs the browser: fall back to a plain par */
  }
  const par = levelPar(level, { rocks });
  cache.set(level.id, par);
  return par;
}
