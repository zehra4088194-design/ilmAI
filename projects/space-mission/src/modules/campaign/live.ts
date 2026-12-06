import { G, SOFT } from "../../lib/sim/constants.ts";
import type { Body, Engine } from "../../lib/sim/engine.ts";

/** What is going on in the field right now. Computed a few times a second, never per frame. */
export type Live = {
  bodies: number;
  stars: number;
  /** Rocks bound to the heaviest star (same rule the base missions use: E<0, 45<r<600). */
  bound: number;
  /** Farthest distance of a rock that is on an escape trajectory (E>0), 0 if none. */
  escapeDist: number;
  topRockMass: number;
  topMass: number;
  binary: boolean;
  asteroidBelts: number;
  kuiperBelts: number;
  forms: Record<string, number>;
};

export const emptyLive = (): Live => ({
  bodies: 0,
  stars: 0,
  bound: 0,
  escapeDist: 0,
  topRockMass: 0,
  topMass: 0,
  binary: false,
  asteroidBelts: 0,
  kuiperBelts: 0,
  forms: {},
});

/**
 * Two real stars (not black holes, at least 5000 mass) bound to each other and not touching. Mirrors the base "binary" goal.
 * With `minId`, at least one of the pair must have been added by the player (id above the baseline).
 */
export function hasBinary(bodies: Body[], minId = 0): boolean {
  const stars = bodies.filter((b) => b.kind === "star" && b.form !== "hole" && b.mass >= 5000);
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      const a = stars[i]!;
      const b = stars[j]!;
      if (a.id <= minId && b.id <= minId) continue;
      const r = Math.hypot(a.x - b.x, a.y - b.y);
      const v2 = (a.vx - b.vx) ** 2 + (a.vy - b.vy) ** 2;
      const energy = 0.5 * v2 - (G * (a.mass + b.mass)) / Math.sqrt(r * r + SOFT * SOFT);
      if (energy < 0 && r > a.radius + b.radius + 6 && r < 520) return true;
    }
  }
  return false;
}

/**
 * `minId` is the id baseline: bodies at or below it came from the seeded scene or a mission setup, not from the player.
 * Orbit, escape and binary counts only include player bodies, so doing nothing never unlocks "First Orbit".
 */
export function liveSnapshot(engine: Pick<Engine, "bodies" | "belts">, minId = 0): Live {
  const live = emptyLive();
  const bodies = engine.bodies;
  live.bodies = bodies.length;
  let star: Body | null = null;
  for (const b of bodies) {
    live.forms[b.form] = (live.forms[b.form] ?? 0) + 1;
    if (b.mass > live.topMass) live.topMass = b.mass;
    if (b.kind === "star") {
      live.stars += 1;
      if (!star || b.mass > star.mass) star = b;
    } else if (b.mass > live.topRockMass) live.topRockMass = b.mass;
  }
  if (star) {
    for (const b of bodies) {
      if (b.kind !== "rock" || b.id <= minId) continue;
      const r = Math.hypot(b.x - star.x, b.y - star.y);
      const v2 = (b.vx - star.vx) ** 2 + (b.vy - star.vy) ** 2;
      const energy = 0.5 * v2 - (G * star.mass) / Math.sqrt(r * r + SOFT * SOFT);
      if (energy < 0) {
        if (r > 45 && r < 600) live.bound += 1;
      } else if (r > live.escapeDist) live.escapeDist = r;
    }
  }
  live.binary = live.stars >= 2 && hasBinary(bodies, minId);
  for (const belt of engine.belts) {
    if (belt.kind === "asteroid") live.asteroidBelts += 1;
    else live.kuiperBelts += 1;
  }
  return live;
}
