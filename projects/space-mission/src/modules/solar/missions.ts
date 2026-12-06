// Missions for the Solar System module. Pure logic: setup(engine) builds a scenario, step() judges it.
import { G, SOFT, tangential, circularSpeed } from "../../lib/sim/constants.ts";
import type { Engine, Body } from "../../lib/sim/engine.ts";
import { spawnRealSolarSystem, orbitElements, sunEnergy, type SolarHandle } from "./sim.ts";
import { REAL_SYSTEM_IDS, PLANET_IDS, auToSim, HABITABLE_ZONE_AU } from "./data.ts";

export type MissionId =
  | "solar:moon-orbit" | "solar:capture-comet" | "solar:jupiter-slingshot" | "solar:stable-60" | "solar:habitable-safe";

export type ProbeKind = "probe" | "comet";
export type ProbeRec = {
  body: Body;
  kind: ProbeKind;
  /** Heliocentric specific energy when thrown (negative = bound). */
  launchE: number;
  hold: number;
  minJ: number;
  eIn: number | null;
  eOut: number | null;
};

export type Runtime = {
  id: MissionId;
  t: number;
  status: "running" | "won" | "lost";
  /** 0..1 */
  progress: number;
  message: string;
  handle: SolarHandle;
  sun: Body;
  probes: ProbeRec[];
  intruder: Body | null;
  /** Habitable-zone band in sim px, set for the habitable mission. */
  band: { inner: number; outer: number } | null;
  /** Planets the stability checks watch. */
  watch: Body[];
};

export type MissionDef = {
  id: MissionId;
  title: string;
  brief: string;
  hint: string;
  /** Which throwables the mission offers. */
  tools: ProbeKind[];
  /** Win text. */
  win: string;
  setup: (engine: Engine) => Runtime;
  step: (rt: Runtime, engine: Engine, dt: number) => void;
};

const HOLD_ORBIT = 8;
const HOLD_COMET = 10;
const SLING_GAIN = 1500;
const STABLE_SECONDS = 60;
const HZ_SECONDS = 30;

const alive = (engine: Engine, b: Body) => engine.bodies.includes(b);

function base(id: MissionId, engine: Engine, ids: readonly string[]): Runtime {
  engine.clear();
  const handle = spawnRealSolarSystem(engine, { belts: false, ids });
  const sun = handle.byId.get("sun")!;
  return { id, t: 0, status: "running", progress: 0, message: "", handle, sun, probes: [], intruder: null, band: null, watch: [] };
}

/** Throw something (the player's probe or comet) and tag it for the mission. */
export function registerProbe(rt: Runtime, body: Body, kind: ProbeKind) {
  rt.probes.push({ body, kind, launchE: sunEnergy(body, rt.sun), hold: 0, minJ: Infinity, eIn: null, eOut: null });
}

/**
 * The body a throw is measured against: the smallest planet whose sphere of influence
 * (distance * (m/M)^0.4, Laplace) contains the point; otherwise the heaviest body (the Sun).
 */
export function dominantBody(bodies: readonly Body[], x: number, y: number): Body | null {
  let star: Body | null = null;
  for (const b of bodies) if (!star || b.mass > star.mass) star = b;
  if (!star) return null;
  let best: Body | null = null;
  let bestSoi = Infinity;
  for (const b of bodies) {
    if (b === star) continue;
    const soi = Math.max(b.radius * 3, Math.hypot(b.x - star.x, b.y - star.y) * Math.pow(b.mass / star.mass, 0.4));
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < soi && soi < bestSoi) { best = b; bestSoi = soi; }
  }
  return best ?? star;
}

export function boundEnergy(b: Body, c: Body): number {
  const d = Math.hypot(b.x - c.x, b.y - c.y);
  const v2 = (b.vx - c.vx) ** 2 + (b.vy - c.vy) ** 2;
  return 0.5 * v2 - (G * (c.mass + b.mass)) / Math.sqrt(d * d + SOFT * SOFT);
}

function fail(rt: Runtime, message: string) { rt.status = "lost"; rt.message = message; }
function win(rt: Runtime, message: string) { rt.status = "won"; rt.progress = 1; rt.message = message; }

function addIntruder(engine: Engine, rt: Runtime, o: { x: number; y: number; vx: number; vy: number; mass: number; radius: number; color: string }) {
  const b = engine.spawn({ x: o.x, y: o.y, vx: o.vx, vy: o.vy, mass: o.mass, color: o.color, kind: "rock", form: "rock", planet: "gas" });
  if (b) { b.radius = o.radius; rt.intruder = b; }
  return b;
}

export const INTRUDER_STABLE = { x: -2500, y: 700, vx: 150, vy: -35, mass: 90, radius: 4.5, color: "#c0715a" };
export const INTRUDER_HZ = { x: 489, y: 929, vx: -68, vy: -86, mass: 500, radius: 6, color: "#d27a52" };

export const MISSIONS: readonly MissionDef[] = [
  {
    id: "solar:moon-orbit",
    title: "Moon orbit",
    brief: "Put a probe into orbit around Earth and keep it there for 8 seconds. Pick Probe, then drag: speeds are measured relative to the nearest big body, so a gentle sideways nudge near Earth makes an orbit.",
    hint: "Start about 15 px from Earth and aim sideways. Watch the guide: you want 'Orbit'.",
    tools: ["probe"],
    win: "Probe in stable orbit around Earth. That is how the Apollo and Artemis missions reach the Moon.",
    setup(engine) { return base("solar:moon-orbit", engine, ["sun", "earth"]); },
    step(rt, engine, dt) {
      const earth = rt.handle.byId.get("earth")!;
      let best = 0;
      for (const p of rt.probes) {
        if (!alive(engine, p.body)) { p.hold = 0; continue; }
        const d = Math.hypot(p.body.x - earth.x, p.body.y - earth.y);
        if (boundEnergy(p.body, earth) < 0 && d > earth.radius + 2 && d < 26) p.hold += dt; else p.hold = 0;
        best = Math.max(best, p.hold);
      }
      rt.progress = Math.min(1, best / HOLD_ORBIT);
      rt.message = best > 0 ? `In orbit around Earth: ${best.toFixed(1)} / ${HOLD_ORBIT} s` : "Launch a probe near Earth.";
      if (best >= HOLD_ORBIT) win(rt, MISSIONS[0]!.win);
    },
  },
  {
    id: "solar:capture-comet",
    title: "Capture a comet",
    brief: "A comet falling in from the outer dark is unbound: it will pass the Sun once and leave forever. Throw a Comet from the far edge faster than escape speed, then let Jupiter's gravity brake it into a bound orbit that stays between 50 and 1500 px for 10 seconds.",
    hint: "Aim to pass just behind Jupiter, on the side it is moving away from. Close passes bend the path most.",
    tools: ["comet"],
    win: "Captured! Short-period 'Jupiter-family' comets get their orbits exactly this way.",
    setup(engine) { return base("solar:capture-comet", engine, ["sun", "earth", "jupiter", "saturn"]); },
    step(rt, engine, dt) {
      let best = 0;
      let msg = "Throw a comet from the outskirts, faster than escape speed.";
      for (const p of rt.probes) {
        if (p.kind !== "comet" || !alive(engine, p.body)) { p.hold = 0; continue; }
        if (p.launchE < 0) { msg = "That comet started bound, so it does not count. Throw one that is unbound."; continue; }
        const el = orbitElements(p.body, rt.sun);
        if (sunEnergy(p.body, rt.sun) < 0 && el.rp > 50 && el.ra < 1500) { p.hold += dt; msg = `Captured: ${p.hold.toFixed(1)} / ${HOLD_COMET} s`; } else p.hold = 0;
        best = Math.max(best, p.hold);
      }
      rt.progress = Math.min(1, best / HOLD_COMET);
      rt.message = msg;
      if (best >= HOLD_COMET) win(rt, MISSIONS[1]!.win);
    },
  },
  {
    id: "solar:jupiter-slingshot",
    title: "Jupiter slingshot",
    brief: "Launch a probe from Earth on a bound path, then use Jupiter's gravity to fling it faster. Gain at least 1500 units of orbital energy across the encounter. Escaping the Solar System is the dream.",
    hint: "Start 50-60 px from Earth (Earth's own pull would trap a closer probe). Add a gentle forward push, wait for Jupiter to be ahead, and pass it on its trailing side.",
    tools: ["probe"],
    win: "Gravity assist achieved. Voyager 2 used exactly this trick to reach Neptune.",
    setup(engine) { return base("solar:jupiter-slingshot", engine, ["sun", "earth", "jupiter"]); },
    step(rt, engine, dt) {
      const jup = rt.handle.byId.get("jupiter")!;
      let best = 0;
      let msg = "Launch a probe from Earth toward Jupiter (bound orbit only).";
      for (const p of rt.probes) {
        if (!alive(engine, p.body)) continue;
        const d = Math.hypot(p.body.x - jup.x, p.body.y - jup.y);
        const e = sunEnergy(p.body, rt.sun);
        if (d < 260 && p.eIn === null && p.hold === 0) {
          if (e >= 0) { p.hold = -1; } else p.eIn = e;
        }
        if (p.hold < 0) { msg = "That probe reached Jupiter already escaping, so Jupiter did not give the boost. Launch slower."; continue; }
        if (p.eIn !== null) {
          p.minJ = Math.min(p.minJ, d);
          if (d > 300 && p.eOut === null && p.minJ < 200) p.eOut = e;
          const gain = (p.eOut ?? e) - p.eIn;
          best = Math.max(best, gain);
          msg = `Encounter: orbital energy ${gain >= 0 ? "+" : ""}${Math.round(gain)} (need +${SLING_GAIN})`;
          if (p.eOut !== null && gain >= SLING_GAIN) { rt.progress = 1; win(rt, MISSIONS[2]!.win + (e >= 0 ? " Your probe is now on an escape path!" : "")); return; }
          if (p.eOut !== null && gain < SLING_GAIN) { msg = `Boost was only ${Math.round(gain)}. Try a closer pass on Jupiter's trailing side.`; p.eIn = null; p.eOut = null; p.minJ = Infinity; p.hold = 1; }
        }
      }
      rt.progress = Math.max(0, Math.min(1, best / SLING_GAIN));
      rt.message = msg;
    },
  },
  {
    id: "solar:stable-60",
    title: "Keep the Solar System stable for 60 s",
    brief: "A rogue planet (twice Saturn's mass in this scaled model) is plunging in from the dark, aimed at the outer planets. Grab it and fling it somewhere harmless so all eight planets stay bound to the Sun and nobody merges for 60 seconds.",
    hint: "Press on the red rogue planet and drag away from the system, then release. Do it early.",
    tools: [],
    win: "The Solar System survived. In reality such flybys are rare but real: stars passing within a few thousand AU would be enough to disturb the Kuiper belt.",
    setup(engine) {
      const ids = REAL_SYSTEM_IDS.filter((i) => i !== "halley");
      const rt = base("solar:stable-60", engine, ids);
      rt.watch = PLANET_IDS.map((i) => rt.handle.byId.get(i)!).filter(Boolean);
      addIntruder(engine, rt, INTRUDER_STABLE);
      return rt;
    },
    step(rt, engine, dt) {
      rt.t += dt;
      for (const p of rt.watch) {
        if (!alive(engine, p)) return fail(rt, "A planet was swallowed in a collision.");
        const e = sunEnergy(p, rt.sun);
        const r = Math.hypot(p.x - rt.sun.x, p.y - rt.sun.y);
        if (e >= 0 || r > 4200) return fail(rt, "A planet was thrown out of the Solar System.");
      }
      rt.progress = Math.min(1, rt.t / STABLE_SECONDS);
      rt.message = `Stable for ${Math.min(rt.t, STABLE_SECONDS).toFixed(0)} / ${STABLE_SECONDS} s`;
      if (rt.t >= STABLE_SECONDS) win(rt, MISSIONS[3]!.win);
    },
  },
  {
    id: "solar:habitable-safe",
    title: "Make Earth habitable-zone safe",
    brief: "The green band is the Sun's habitable zone, where water can stay liquid. A migrating giant planet is crossing the inner system and will wreck Earth's orbit. Fling it away, then keep Earth inside the band, bound and alive, for 30 seconds.",
    hint: "The giant is the orange one. Grab it and fling it outward before it nears Earth.",
    tools: [],
    win: "Earth is safe. Real hot Jupiters formed far out and migrated inward, which is why astronomers think systems like ours are special.",
    setup(engine) {
      const rt = base("solar:habitable-safe", engine, ["sun", "venus", "earth", "moon", "mars"]);
      rt.band = { inner: auToSim(HABITABLE_ZONE_AU.inner), outer: auToSim(HABITABLE_ZONE_AU.outer) };
      rt.watch = [rt.handle.byId.get("earth")!];
      addIntruder(engine, rt, INTRUDER_HZ);
      return rt;
    },
    step(rt, engine, dt) {
      rt.t += dt;
      const earth = rt.watch[0]!;
      const band = rt.band!;
      if (!alive(engine, earth)) return fail(rt, "Earth was destroyed.");
      const r = Math.hypot(earth.x - rt.sun.x, earth.y - rt.sun.y);
      const inside = r >= band.inner && r <= band.outer && sunEnergy(earth, rt.sun) < 0;
      const prev = rt.progress * HZ_SECONDS;
      const now = inside ? prev + dt : 0;
      rt.progress = Math.min(1, now / HZ_SECONDS);
      rt.message = inside ? `Earth in the habitable zone: ${now.toFixed(0)} / ${HZ_SECONDS} s` : "Earth has left the habitable zone!";
      if (now >= HZ_SECONDS) win(rt, MISSIONS[4]!.win);
    },
  },
];

export const MISSION_BY_ID: ReadonlyMap<string, MissionDef> = new Map(MISSIONS.map((m) => [m.id, m]));

/** Reference-solution helpers used by the tests and the in-game "demo" hint. */
export function relativeLaunch(
  engine: Engine, rt: Runtime, kind: ProbeKind, x: number, y: number, rvx: number, rvy: number, mass = kind === "comet" ? 0.05 : 0.01,
): Body | null {
  const ref = dominantBody(engine.bodies, x, y);
  const b = engine.spawn({
    x, y, vx: (ref?.vx ?? 0) + rvx, vy: (ref?.vy ?? 0) + rvy, mass,
    color: kind === "comet" ? "#cfe8ff" : "#ffffff", kind: "rock", form: "rock", planet: kind === "comet" ? "comet" : "debris",
  });
  if (b) { b.radius = 0.5; registerProbe(rt, b, kind); }
  return b;
}

export { tangential, circularSpeed };
