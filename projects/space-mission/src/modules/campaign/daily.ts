import { SWATCH, circularSpeed, tangential } from "../../lib/sim/constants.ts";
import type { Engine } from "../../lib/sim/engine.ts";
import type { Goal, Level } from "../../lib/sim/levels.ts";
import { SOLAR, SPECTRAL, type SpectralClass } from "../../lib/sim/stars.ts";
import type { DailyRecord } from "./store.ts";

/** Small deterministic PRNG (mulberry32). Same seed -> same sequence on every device. */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a string hash -> 32-bit seed. */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Local calendar day, e.g. "2026-11-30". The daily challenge changes at the player's local midnight. */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear().toString().padStart(4, "0");
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  return dateKey(new Date(y, m - 1, d + delta));
}

export type DailyPlanet = { r: number; angle: number; mass: number; speedFactor: number };

export type DailySpec = {
  key: string;
  seed: number;
  title: string;
  brief: string;
  star: SpectralClass;
  planets: DailyPlanet[];
  goal: Goal;
  epoch: number;
};

const ADJECTIVES = ["Amber", "Quiet", "Restless", "Silver", "Crimson", "Distant", "Hollow", "Gilded", "Pale", "Wandering", "Burning", "Frozen", "Velvet", "Lonely", "Bright"];
const NOUNS = ["Tides", "Orbit", "Harbor", "Drift", "Lantern", "Cradle", "Garden", "Compass", "Reef", "Anthem", "Meridian", "Ember", "Threshold", "Carousel", "Dial"];
const PLANET_MASSES = [22, 110, 320, 480, 620, 1400, 2600];
const STAR_CHOICES: SpectralClass[] = ["K", "G", "G", "F", "M", "A"];

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length) % list.length]!;

/** The challenge for a given day. Pure and deterministic. */
export function makeDaily(key: string): DailySpec {
  const seed = hashSeed(`apsis-daily:${key}`);
  const rng = mulberry32(seed);
  const title = `${pick(rng, ADJECTIVES)} ${pick(rng, NOUNS)}`;
  const roll = rng();
  let star = pick(rng, STAR_CHOICES);
  let epoch = 0;

  const count = 2 + Math.floor(rng() * 4); // 2..5 starting worlds
  const planets: DailyPlanet[] = [];
  let r = 110 + rng() * 40;
  for (let i = 0; i < count; i++) {
    planets.push({
      r: Math.round(r),
      angle: rng() * Math.PI * 2,
      mass: pick(rng, PLANET_MASSES),
      speedFactor: 0.95 + rng() * 0.1, // a little eccentricity
    });
    r += 45 + rng() * 55;
  }

  let goal: Goal;
  let brief: string;
  if (roll < 0.45) {
    const need = Math.min(7, count + 1 + Math.floor(rng() * 2));
    const seconds = 20 + 5 * Math.floor(rng() * 5);
    goal = { type: "orbit", count: need, seconds };
    brief = `Keep ${need} bodies bound to the star for ${seconds} seconds. You start with ${count}.`;
  } else if (roll < 0.6) {
    // Must beat the biggest starting world, and stay under 9000: above that a merged rock ignites and stops being a rock.
    const total = planets.reduce((s, p) => s + p.mass, 0);
    const largest = planets.reduce((m, p) => Math.max(m, p.mass), 0);
    const reach = largest + (0.5 + rng() * 0.35) * (total - largest);
    const target = Math.min(8900, Math.max(largest + 10, Math.round(reach / 10) * 10));
    goal = { type: "mass", mass: target };
    brief = `Let the worlds collide until one body passes ${target} mass.`;
  } else if (roll < 0.75) {
    const distance = 700 + 100 * Math.floor(rng() * 8);
    goal = { type: "escape", distance };
    brief = `Throw a world out past ${distance} on an escape orbit.`;
  } else if (roll < 0.9) {
    const seconds = 10 + 5 * Math.floor(rng() * 3);
    goal = { type: "binary", seconds };
    brief = `Add a second star and make the pair orbit each other for ${seconds} seconds.`;
  } else {
    star = "B";
    epoch = 3;
    goal = { type: "event", name: "supernova", count: 1 };
    brief = "This blue-white star is near the end. Let the Epoch run and watch it explode.";
  }
  return { key, seed, title: `Daily: ${title}`, brief, star, planets, goal, epoch };
}

/** Build the system on a live engine. Uses only the spec, never the engine's own RNG. */
export function setupDaily(engine: Engine, spec: DailySpec): void {
  const star = engine.spawn({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    mass: Math.round(SPECTRAL[spec.star].solar * SOLAR),
    color: SPECTRAL[spec.star].color,
    kind: "star",
    form: "ms",
    cls: spec.star,
  });
  if (!star) return;
  for (const p of spec.planets) {
    const dx = Math.cos(p.angle) * p.r;
    const dy = Math.sin(p.angle) * p.r;
    const v = tangential(dx, dy, circularSpeed(star.mass, p.r, p.mass) * p.speedFactor);
    engine.spawn({ x: dx, y: dy, vx: v.vx, vy: v.vy, mass: p.mass, color: engine.nextColor("rock") || SWATCH.world, kind: "rock" });
  }
}

export const dailyLevelId = (key: string) => `campaign:daily-${key}`;

/** The daily as a normal Level so the mission runner can play it. */
export function dailyLevel(spec: DailySpec): Level & { par?: { time: number; spawns: number } } {
  return {
    id: dailyLevelId(spec.key),
    title: spec.title,
    brief: spec.brief,
    goal: spec.goal,
    epoch: spec.epoch,
    setup: (engine) => setupDaily(engine, spec),
  };
}

/** Consecutive finished days ending today (or yesterday, so the streak survives until you miss a whole day). */
export function streakOf(daily: Record<string, DailyRecord | undefined>, today: string): { current: number; best: number } {
  const done = (k: string) => daily[k]?.done === true;
  let cursor = done(today) ? today : addDays(today, -1);
  let current = 0;
  while (done(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  const keys = Object.keys(daily).filter(done).sort();
  let best = 0;
  let run = 0;
  let prev = "";
  for (const k of keys) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    if (run > best) best = run;
    prev = k;
  }
  return { current, best: Math.max(best, current) };
}
