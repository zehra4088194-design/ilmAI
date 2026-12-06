import { GIANT_FRAC, SOLAR, lifetimeMyr } from "../../lib/sim/stars.ts";
import { circularSpeed, tangential } from "../../lib/sim/constants.ts";
import type { Engine } from "../../lib/sim/engine.ts";
import { SYSTEMS, planetA, systemById, type ExoPlanet, type ExoSystem, type PlanetKind } from "./data/systems.ts";

/**
 * Spawn helpers: drop a real exoplanet system into the main Apsis sandbox.
 * The sandbox is a toy N-body in pixels, so:
 *   - orbit radii are COMPRESSED on a log scale (0.01 AU -> ~55 px, 1 AU -> ~380 px), order is preserved;
 *   - planet masses are mapped to the sandbox scale and capped to a fraction of the star's mass for stability;
 *   - periods are NOT to scale. This is stated in the UI.
 */

export const R_NEAR = 55;
export const R_FAR = 380;
export const planetOrbitPx = (aAU: number): number => {
  const l = Math.log10(Math.min(1.2, Math.max(0.01, aAU)));
  return R_NEAR + ((l + 2) / 2.08) * (R_FAR - R_NEAR);
};

/** Real mass (M⊕) to sandbox mass. Earth ≈ 480, Jupiter-class capped near 3000. */
export function sandboxPlanetMass(massEarth: number | undefined, starMass: number): number {
  const m = 480 * Math.pow(Math.max(massEarth ?? 3, 0.01), 0.6);
  return Math.round(Math.min(Math.max(m, 24), 3000, starMass * 0.12));
}

/**
 * Scale planet masses down so each adjacent pair keeps >= ~4 mutual Hill radii of separation
 * (the usual rule of thumb for long-term stability). Radii are sorted inner to outer.
 */
export function stabiliseMasses(radii: readonly number[], masses: readonly number[], starMass: number, floor = 8): number[] {
  let scale = 1;
  for (let i = 0; i + 1 < radii.length; i++) {
    const gap = Math.max(radii[i + 1]! - radii[i]!, 1);
    const rBar = (radii[i]! + radii[i + 1]!) / 2;
    const pair = masses[i]! + masses[i + 1]!;
    scale = Math.min(scale, Math.pow(gap / (4 * rBar), 3) * ((3 * starMass) / pair));
  }
  return masses.map((m) => Math.max(floor, Math.round(m * scale)));
}

const PLANET_TYPE: Record<PlanetKind, "rocky" | "gas" | "ice" | "dwarf"> = {
  rocky: "rocky",
  "super-earth": "rocky",
  lava: "rocky",
  ice: "rocky",
  "mini-neptune": "ice",
  neptune: "ice",
  "hot-jupiter": "gas",
  "gas-giant": "gas",
  "rogue-giant": "gas",
};
const PLANET_COLOR: Record<PlanetKind, string> = {
  rocky: "#b7a58f",
  "super-earth": "#7fb8a4",
  lava: "#ff6a2a",
  ice: "#cfe6f2",
  "mini-neptune": "#7aa6e0",
  neptune: "#5b86d6",
  "hot-jupiter": "#e8a35a",
  "gas-giant": "#d9b88a",
  "rogue-giant": "#a8554b",
};

function classFor(teffK: number): "O" | "B" | "A" | "F" | "G" | "K" | "M" {
  if (teffK > 30000) return "O";
  if (teffK > 10000) return "B";
  if (teffK > 7500) return "A";
  if (teffK > 6000) return "F";
  if (teffK > 5200) return "G";
  if (teffK > 3900) return "K";
  return "M";
}

const STAR_COLOR: Record<string, string> = { O: "#9bb0ff", B: "#aabfff", A: "#cad7ff", F: "#f8f7ff", G: "#e3a445", K: "#ffb46b", M: "#ff7a4a" };

export type SpawnResult = { ok: boolean; message: string; bodies: number };

/** Orbit a planet around (cx, cy) with central mass `central` (sandbox units). */
function addPlanet(engine: Engine, cx: number, cy: number, vx0: number, vy0: number, central: number, p: ExoPlanet, r: number, angle: number, mass: number) {
  const dx = Math.cos(angle) * r;
  const dy = Math.sin(angle) * r;
  const v = tangential(dx, dy, circularSpeed(central, r, mass));
  return engine.spawn({ x: cx + dx, y: cy + dy, vx: vx0 + v.vx, vy: vy0 + v.vy, mass, color: PLANET_COLOR[p.kind], kind: "rock", planet: PLANET_TYPE[p.kind] });
}

/**
 * Spawn a system by catalogue id (see SYSTEMS) at world position (cx, cy). Clears nothing.
 * `maxPlanets` limits how many planets are added (useful for missions that leave room for the player).
 */
export function spawnExoSystem(engine: Engine, id: string, cx: number, cy: number, maxPlanets = 99): SpawnResult {
  const sys: ExoSystem = systemById(id);
  if (!SYSTEMS.some((s) => s.id === id)) return { ok: false, message: `Unknown system ${id}`, bodies: 0 };
  const before = engine.bodies.length;
  const room = 56 - before;
  const need = (sys.host ? (sys.companion ? 2 : 1) : 0) + Math.min(sys.planets.length, maxPlanets);
  if (room < need) return { ok: false, message: `Not enough room: needs ${need} bodies, ${Math.max(room, 0)} free.`, bodies: 0 };

  if (sys.hostKind === "none") {
    sys.planets.slice(0, maxPlanets).forEach((p, i) => {
      const ang = 0.6 + i * 2.4;
      engine.spawn({
        x: cx + Math.cos(ang) * (120 + i * 60),
        y: cy + Math.sin(ang) * (90 + i * 50),
        vx: -Math.cos(ang) * 22 + i * 6,
        vy: -Math.sin(ang) * 22,
        mass: sandboxPlanetMass(p.massEarth, 20000),
        color: PLANET_COLOR[p.kind],
        kind: "rock",
        planet: PLANET_TYPE[p.kind],
      });
    });
    return { ok: true, message: "Rogue planets spawned: no star, no orbit. Watch them drift.", bodies: engine.bodies.length - before };
  }

  const host = sys.host!;
  let starMass = Math.max(Math.round(host.massSolar * SOLAR), 1);
  const planets = sys.planets.slice(0, maxPlanets);

  if (sys.companion) {
    // circumbinary: two stars about their barycentre, planets farther out around the pair
    const c = sys.companion;
    const mA = Math.round(host.massSolar * SOLAR);
    const mB = Math.round(c.massSolar * SOLAR);
    const total = mA + mB;
    const sep = 64;
    const rA = (mB / total) * sep;
    const rB = (mA / total) * sep;
    const vRel = circularSpeed(total, sep);
    const vA = (mB / total) * vRel;
    const vB = (mA / total) * vRel;
    engine.spawn({ x: cx - rA, y: cy, vx: 0, vy: -vA, mass: mA, color: STAR_COLOR[classFor(host.teffK)]!, kind: "star", form: "ms", cls: classFor(host.teffK), msMass: host.massSolar });
    engine.spawn({ x: cx + rB, y: cy, vx: 0, vy: vB, mass: mB, color: STAR_COLOR[classFor(c.teffK)]!, kind: "star", form: "ms", cls: classFor(c.teffK), msMass: c.massSolar });
    const rs = planets.map((_, i) => 210 + i * 40);
    const ms = stabiliseMasses(rs, planets.map((p) => sandboxPlanetMass(p.massEarth, total)), total);
    planets.forEach((p, i) => {
      addPlanet(engine, cx, cy, 0, 0, total, p, rs[i]!, 0.8 + i * 1.3, ms[i]!);
    });
    return { ok: true, message: "Circumbinary system spawned. Distances compressed, periods not to scale.", bodies: engine.bodies.length - before };
  }

  const cls = classFor(host.teffK);
  if (sys.hostKind === "pulsar") {
    starMass = 42000;
    engine.spawn({ x: cx, y: cy, vx: 0, vy: 0, mass: starMass, color: "#9fd0ff", kind: "star", form: "neutron" });
  } else {
    engine.spawn({ x: cx, y: cy, vx: 0, vy: 0, mass: starMass, color: STAR_COLOR[cls]!, kind: "star", form: "ms", cls, msMass: host.massSolar });
  }
  const rs = planets.map((p) => planetOrbitPx(planetA(sys, p)));
  // The log compression can pack outer planets together: keep adjacent pairs Hill-stable.
  const ms = stabiliseMasses(rs, planets.map((p) => sandboxPlanetMass(p.massEarth, starMass)), starMass);
  planets.forEach((p, i) => {
    addPlanet(engine, cx, cy, 0, 0, starMass, p, rs[i]!, i * 0.9 + 0.3, ms[i]!);
  });
  return { ok: true, message: `${sys.name} spawned. Orbit distances are compressed (log scale) and periods are not to scale.`, bodies: engine.bodies.length - before };
}

export type EvolvedKind = "giant" | "supergiant";

/**
 * Spawn a star at the peak of its swollen phase. The engine only shows a giant when `age` is past the main-sequence
 * lifetime, so we set it explicitly. The supergiant's gravitational mass is capped (120,000) to stay well clear of the
 * engine's black-hole threshold; its evolutionary mass (msMass) still sets its class and fate.
 */
export function spawnEvolvedStar(engine: Engine, kind: EvolvedKind, x: number, y: number): SpawnResult {
  if (engine.bodies.length >= 56) return { ok: false, message: "The sandbox is full.", bodies: 0 };
  const supergiant = kind === "supergiant";
  const msMass = supergiant ? 12 : 1;
  const cls = supergiant ? "B" : "G";
  const body = engine.spawn({
    x,
    y,
    vx: 0,
    vy: 0,
    mass: supergiant ? 120000 : 18000,
    color: "#ff7a4a",
    kind: "star",
    form: kind,
    cls,
    msMass,
    age: lifetimeMyr(msMass) * (1 + GIANT_FRAC),
  });
  if (!body) return { ok: false, message: "The sandbox is full.", bodies: 0 };
  return {
    ok: true,
    message: supergiant ? "Red supergiant (Betelgeuse-like). Gravity is scaled down for the sandbox." : "Red giant: the Sun, about 5 billion years from now.",
    bodies: 1,
  };
}
