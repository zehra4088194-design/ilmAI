// Spawn helpers for the Real Solar System. Pure logic (no DOM), runs under node --experimental-strip-types.
import { circularSpeed, tangential, G, SOFT } from "../../lib/sim/constants.ts";
import type { Engine, Body } from "../../lib/sim/engine.ts";
import { BODY_BY_ID, BODIES, REAL_SYSTEM_IDS, SUN_ID, type SimBody } from "./data.ts";

export type SpawnCtx = {
  /** Where the Sun goes. */
  x: number;
  y: number;
  /** Extra velocity applied to the whole system (the preset fling). */
  vx: number;
  vy: number;
  /** id -> live body, so children find their parent. */
  live: Map<string, Body>;
};

export const newCtx = (x = 0, y = 0, vx = 0, vy = 0): SpawnCtx => ({ x, y, vx, vy, live: new Map() });

/** Spawn one catalogue body on its default orbit around its parent (which must already be live). */
export function spawnCatalogBody(engine: Engine, def: SimBody, ctx: SpawnCtx): Body | null {
  const parent = def.parent ? ctx.live.get(def.parent) : null;
  if (def.parent && !parent) return null;
  const isStar = def.cls === "star";
  let x = ctx.x;
  let y = ctx.y;
  let vx = ctx.vx;
  let vy = ctx.vy;
  if (parent && def.e > 1) {
    // Unbound visitor ('Oumuamua): comes in on a hyperbola, faster than escape speed, aimed to pass close to the parent.
    const dx = Math.cos(def.phase) * def.a, dy = Math.sin(def.phase) * def.a;
    const sp = Math.sqrt((2 * G * parent.mass) / def.a) * 1.3;
    const ang = Math.atan2(-dy, -dx) + 0.09;
    x = parent.x + dx; y = parent.y + dy;
    vx = parent.vx + Math.cos(ang) * sp; vy = parent.vy + Math.sin(ang) * sp;
  } else if (parent) {
    const rp = def.a * (1 - def.e);
    const dx = Math.cos(def.phase) * rp;
    const dy = Math.sin(def.phase) * rp;
    const vc = circularSpeed(parent.mass, rp, def.mass) * Math.sqrt(1 + def.e);
    const t = tangential(dx, dy, def.retro ? -vc : vc);
    x = parent.x + dx;
    y = parent.y + dy;
    vx = parent.vx + t.vx;
    vy = parent.vy + t.vy;
  }
  const body = engine.spawn({
    x, y, vx, vy,
    mass: def.mass,
    color: def.color,
    kind: isStar ? "star" : "rock",
    form: isStar ? "ms" : "rock",
    cls: isStar ? "G" : undefined,
    planet: isStar ? null : def.planet,
    age: isStar ? 4600 : undefined,
    msMass: isStar ? 1 : undefined,
  });
  if (!body) return null;
  // The engine derives radius from mass; the real-system radii are tuned for stable moons.
  body.radius = def.radius;
  ctx.live.set(def.id, body);
  return body;
}

/** Remove the net momentum so the system does not drift off screen, and put the centre of mass at (x, y). */
export function zeroMomentum(engine: Engine, ids: Iterable<Body>, x: number, y: number, vx: number, vy: number) {
  let m = 0, px = 0, py = 0, cx = 0, cy = 0;
  const list = [...ids];
  for (const b of list) {
    m += b.mass; px += b.vx * b.mass; py += b.vy * b.mass; cx += b.x * b.mass; cy += b.y * b.mass;
  }
  if (m <= 0) return;
  const dvx = px / m - vx, dvy = py / m - vy, dx = cx / m - x, dy = cy / m - y;
  for (const b of list) {
    b.vx -= dvx; b.vy -= dvy; b.x -= dx; b.y -= dy; b.px = b.x; b.py = b.y;
  }
}

export type SolarHandle = {
  ctx: SpawnCtx;
  bodies: Body[];
  /** catalogue id -> live body */
  byId: Map<string, Body>;
  /** Cosmetic belts requested in the engine (max 3, no gravity). */
  engineBelts: boolean;
};

/**
 * Spawn the full Real Solar System: Sun, 8 planets, 11 moons, 5 dwarf planets, Halley's Comet,
 * plus the asteroid and Kuiper belts as the engine's cosmetic rings. The Oort cloud is a visual hint
 * drawn by the scene, never a body.
 */
export function spawnRealSolarSystem(
  engine: Engine,
  opts: { x?: number; y?: number; vx?: number; vy?: number; ids?: readonly string[]; belts?: boolean } = {},
): SolarHandle {
  const ctx = newCtx(opts.x ?? 0, opts.y ?? 0, opts.vx ?? 0, opts.vy ?? 0);
  const ids = opts.ids ?? REAL_SYSTEM_IDS;
  const bodies: Body[] = [];
  for (const id of ids) {
    const def = BODY_BY_ID.get(id);
    if (!def) continue;
    const b = spawnCatalogBody(engine, def, ctx);
    if (b) bodies.push(b);
  }
  zeroMomentum(engine, bodies, ctx.x, ctx.y, ctx.vx, ctx.vy);
  let belts = false;
  const sun = ctx.live.get(SUN_ID);
  if (opts.belts !== false && sun) {
    belts = engine.spawnBelt("asteroid", sun.x + 570, sun.y) === "ok";
    engine.spawnBelt("kuiper", sun.x + 1790, sun.y);
  }
  return { ctx, bodies, byId: ctx.live, engineBelts: belts };
}

/** Spawn a single catalogue body (and any missing ancestors: Europa also brings Jupiter and the Sun). */
export function spawnBodyWithParents(
  engine: Engine,
  id: string,
  existing: Map<string, Body>,
  at: { x: number; y: number } = { x: 0, y: 0 },
): Body | null {
  const def = BODY_BY_ID.get(id);
  if (!def) return null;
  const ctx: SpawnCtx = { x: at.x, y: at.y, vx: 0, vy: 0, live: existing };
  const chain: SimBody[] = [];
  let cur: SimBody | undefined = def;
  while (cur && !existing.has(cur.id)) {
    chain.unshift(cur);
    cur = cur.parent ? BODY_BY_ID.get(cur.parent) : undefined;
  }
  let made: Body | null = null;
  for (const d of chain) {
    // Place the first-ever star at the requested spot; everything else orbits what is live.
    const b = spawnCatalogBody(engine, d, ctx);
    if (!b) return null;
    made = b;
  }
  return made ?? existing.get(id) ?? null;
}

/** Five fragments of Shoemaker-Levy 9 on a low-perijove orbit around Jupiter (they will hit it). */
export function spawnSL9(engine: Engine, jupiter: Body, ctx: SpawnCtx): Body[] {
  const def = BODY_BY_ID.get("sl9")!;
  const out: Body[] = [];
  const rp = def.a * (1 - def.e);
  for (let i = 0; i < 5; i++) {
    const phase = def.phase + i * 0.05;
    const dx = Math.cos(phase) * def.a * (1 - def.e);
    const dy = Math.sin(phase) * def.a * (1 - def.e);
    const vc = circularSpeed(jupiter.mass, rp, def.mass) * Math.sqrt(1 + def.e) * (1 - i * 0.012);
    const t = tangential(dx, dy, vc);
    const b = engine.spawn({
      x: jupiter.x + dx, y: jupiter.y + dy, vx: jupiter.vx + t.vx, vy: jupiter.vy + t.vy,
      mass: def.mass, color: def.color, kind: "rock", form: "rock", planet: "comet",
    });
    if (!b) break;
    b.radius = def.radius;
    out.push(b);
    ctx.live.set(`sl9-${String.fromCharCode(65 + i)}`, b);
  }
  return out;
}

/** Heliocentric specific orbital energy of a body (negative = bound). */
export function sunEnergy(b: Body, sun: Body): number {
  const r = Math.hypot(b.x - sun.x, b.y - sun.y);
  const v2 = (b.vx - sun.vx) ** 2 + (b.vy - sun.vy) ** 2;
  return 0.5 * v2 - (G * sun.mass) / Math.sqrt(r * r + SOFT * SOFT);
}

/** Orbit shape about a central body from its position and velocity (Kepler, softening ignored). */
export function orbitElements(b: Body, c: Body): { a: number; e: number; rp: number; ra: number; bound: boolean } {
  const rx = b.x - c.x, ry = b.y - c.y;
  const vx = b.vx - c.vx, vy = b.vy - c.vy;
  const r = Math.hypot(rx, ry) || 1e-9;
  const mu = G * (c.mass + b.mass);
  const energy = 0.5 * (vx * vx + vy * vy) - mu / r;
  const h = rx * vy - ry * vx;
  const bound = energy < 0;
  const a = bound ? -mu / (2 * energy) : Infinity;
  const e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (mu * mu)));
  const rp = (h * h) / (mu * (1 + e));
  const ra = bound ? a * (1 + e) : Infinity;
  return { a, e, rp, ra, bound };
}

/** The catalogue defs that are real worlds (excludes the Sun). */
export const WORLD_DEFS: readonly SimBody[] = BODIES.filter((b) => b.cls !== "star");

/** Spawn any catalogue id (handles Shoemaker-Levy 9's fragment train) together with missing ancestors. */
export function spawnCatalog(engine: Engine, id: string, live: Map<string, Body>, at = { x: 0, y: 0 }): Body | null {
  if (id === "sl9") {
    const jup = spawnBodyWithParents(engine, "jupiter", live, at);
    if (!jup) return null;
    const ctx: SpawnCtx = { x: at.x, y: at.y, vx: 0, vy: 0, live };
    return spawnSL9(engine, jup, ctx)[0] ?? null;
  }
  return spawnBodyWithParents(engine, id, live, at);
}
