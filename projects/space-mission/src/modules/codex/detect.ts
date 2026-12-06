// Pure detection of "what has the player met?" from engine state. Called at ~2 Hz by watch.ts.
import { G, SOFT } from "../../lib/sim/constants.ts";
import type { Body } from "../../lib/sim/engine.ts";
import { isStarForm } from "../../lib/sim/stars.ts";

type B = Pick<Body, "x" | "y" | "vx" | "vy" | "mass" | "form" | "cls" | "planet">;
export type Scannable = {
  bodies: ReadonlyArray<B>;
  belts: ReadonlyArray<{ kind: string }>;
  stats: { supernova: number; nova: number; hole: number };
};

const PLANET_ID: Record<string, string> = {
  comet: "codex:comet",
  debris: "codex:asteroid",
  moon: "codex:moon",
  dwarf: "codex:dwarf-planet",
  rocky: "codex:rocky-planet",
  ocean: "codex:ocean-world",
  gas: "codex:gas-giant",
  ice: "codex:ice-giant",
};

const FORM_ID: Partial<Record<B["form"], string>> = {
  protostar: "codex:protostar",
  ms: "codex:main-sequence",
  giant: "codex:red-giant",
  supergiant: "codex:red-supergiant",
  wd: "codex:white-dwarf",
  neutron: "codex:neutron-star",
  hole: "codex:black-hole",
  brown: "codex:brown-dwarf",
};

/** Bound pair test with the sim's softened gravity: kinetic < potential, within `maxR` px. */
export function isBound(ax: number, ay: number, avx: number, avy: number, am: number, bx: number, by: number, bvx: number, bvy: number, bm: number, maxR: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const r = Math.hypot(dx, dy);
  if (r > maxR) return false;
  const dvx = bvx - avx;
  const dvy = bvy - avy;
  const m = am + bm;
  return 0.5 * (dvx * dvx + dvy * dvy) < (G * m) / Math.sqrt(r * r + SOFT * SOFT);
}

export function scan(engine: Scannable): string[] {
  const ids = new Set<string>();
  const bodies = engine.bodies;
  const n = bodies.length;
  if (n >= 2) ids.add("codex:gravity");

  const stars: B[] = [];
  for (const b of bodies) {
    const f = FORM_ID[b.form];
    if (f) ids.add(f);
    if (b.form === "ms" || b.form === "giant" || b.form === "supergiant") {
      if (b.cls) ids.add(`codex:class-${b.cls}`);
    }
    if (b.form === "rock") ids.add(b.planet ? (PLANET_ID[b.planet] ?? "codex:asteroid") : "codex:asteroid");
    if (isStarForm(b.form)) stars.push(b);
  }
  for (const belt of engine.belts) ids.add(belt.kind === "kuiper" ? "codex:kuiper-belt" : "codex:asteroid-belt");
  if (engine.stats.nova > 0) {
    ids.add("codex:planetary-nebula");
    ids.add("codex:white-dwarf");
  }
  if (engine.stats.supernova > 0) ids.add("codex:supernova");
  if (engine.stats.hole > 0) ids.add("codex:black-hole");

  // Orbits: any bound pair that includes a star-form body or a heavier partner.
  let binary: [B, B] | null = null;
  for (let i = 0; i < n; i++) {
    const a = bodies[i]!;
    for (let j = i + 1; j < n; j++) {
      const b = bodies[j]!;
      if (!isBound(a.x, a.y, a.vx, a.vy, a.mass, b.x, b.y, b.vx, b.vy, b.mass, 900)) continue;
      ids.add("codex:orbit");
      if (isStarForm(a.form) && isStarForm(b.form) && Math.hypot(a.x - b.x, a.y - b.y) < 700) {
        ids.add("codex:binary-star");
        binary = binary ?? [a, b];
      }
    }
  }
  if (binary) {
    const [a, b] = binary;
    const m = a.mass + b.mass;
    const cx = (a.x * a.mass + b.x * b.mass) / m;
    const cy = (a.y * a.mass + b.y * b.mass) / m;
    const cvx = (a.vx * a.mass + b.vx * b.mass) / m;
    const cvy = (a.vy * a.mass + b.vy * b.mass) / m;
    for (const c of stars) {
      if (c === a || c === b) continue;
      if (isBound(cx, cy, cvx, cvy, m, c.x, c.y, c.vx, c.vy, c.mass, 3000)) {
        ids.add("codex:triple-star");
        break;
      }
    }
  }
  // Cluster: a star with 5+ other stars within 500 px.
  if (stars.length >= 6) {
    for (const s of stars) {
      let near = 0;
      for (const o of stars) if (o !== s && Math.hypot(o.x - s.x, o.y - s.y) < 500) near++;
      if (near >= 5) {
        ids.add("codex:star-cluster");
        break;
      }
    }
  }
  return [...ids];
}
