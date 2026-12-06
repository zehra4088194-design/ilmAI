import { A_MOON, DEG, MU_EARTH, N_MOON, R_EARTH, R_MOON, TAU } from "./constants.ts";
import {
  altitude,
  circularBodyAt,
  circularState,
  createEarthMoonWorld,
  DEFAULT_SHIP,
  orbitAboutEarth,
  type CircularBody,
  type EarthMoonWorld,
} from "./earth-moon.ts";
import { orbit2D, orbitalPeriod } from "./kepler.ts";
import { createShip, energyAbout, stepShip, type Ship, type ShipConfig, makeAttractors } from "./ship-core.ts";
import { hohmann } from "./maneuver.ts";
import { ISS } from "./constants.ts";

export type MissionId =
  | "orbit:reach-moon"
  | "orbit:dock-iss"
  | "orbit:geo-sat"
  | "orbit:hohmann-moon"
  | "orbit:cleanup"
  | "orbit:slingshot";

export type MissionStatus = "running" | "complete" | "failed";

export type MissionRuntime = {
  def: MissionDef;
  world: EarthMoonWorld;
  cfg: ShipConfig;
  ship: Ship;
  bodies: CircularBody[]; // ISS / debris
  captured: Record<string, boolean>;
  status: MissionStatus;
  /** One-line progress shown in the HUD. */
  progress: string;
  /** Free-form per-mission memory. */
  mem: Record<string, number>;
  /** When true the docking mini-game should start (ISS mission). */
  dockReady: boolean;
  dockDone: boolean;
  reason: string;
};

export type MissionDef = {
  id: MissionId;
  title: string;
  brief: string;
  hint: string;
  dvBudget: number;
  difficulty: 1 | 2 | 3;
  setup(): { phase0: number; ship: Ship; bodies: CircularBody[] };
};

const LEO = 300;
const leoShip = (alt = LEO, ang = 0) => {
  const c = circularState(R_EARTH + alt, ang);
  return createShip(c.x, c.y, c.vx, c.vy, ang + Math.PI / 2);
};

export const MISSIONS: MissionDef[] = [
  {
    id: "orbit:reach-moon",
    title: "Reach the Moon",
    brief:
      "You are in a 300 km parking orbit. Fly any trajectory that passes within 5,000 km of the Moon's surface. Use the planner or aim by hand: the dashed ghost Moon shows where it will be when you arrive.",
    hint: "A burn of ~3.1 km/s prograde, timed so the Moon is ~115° ahead of you, does it. The planner finds the window.",
    dvBudget: 4.5,
    difficulty: 1,
    setup: () => ({ phase0: 100 * DEG, ship: leoShip(), bodies: [] }),
  },
  {
    id: "orbit:dock-iss",
    title: "Dock with the ISS orbit",
    brief:
      "Rendezvous with a station in a 420 km orbit (ISS-class, ~93 min). Get within 3 km at low relative speed, then fly the final approach with thrusters in the docking mini-game (Clohessy–Wiltshire relative motion).",
    hint: "You are lower and so faster: the planner waits for the phase window, burns up, then circularises. Then match speed.",
    dvBudget: 0.6,
    difficulty: 2,
    setup: () => ({
      phase0: 0,
      ship: leoShip(300, 0),
      bodies: [{ id: "iss", name: "Station", r: R_EARTH + ISS.altKm, angle0: 2.2, dir: 1 }],
    }),
  },
  {
    id: "orbit:geo-sat",
    title: "Place a GEO satellite",
    brief:
      "Deliver a satellite to a circular geostationary orbit: radius 42,164 km (35,786 km altitude), period one sidereal day. Hold it within 400 km, eccentricity < 0.01.",
    hint: "Hohmann transfer: ~2.4 km/s to the transfer ellipse, coast 5.3 h, then ~1.5 km/s at apogee to circularise.",
    dvBudget: 4.3,
    difficulty: 2,
    setup: () => ({ phase0: 0, ship: leoShip(), bodies: [] }),
  },
  {
    id: "orbit:hohmann-moon",
    title: "Hohmann to the Moon",
    brief:
      "Same destination, tighter budget: do it with a true Hohmann-style transfer using at most 3.25 km/s of Δv and pass within 8,000 km of the lunar surface.",
    hint: "Every m/s counts. Do not waste fuel on corrections: let the planner pick the burn time and size.",
    dvBudget: 3.25,
    difficulty: 2,
    setup: () => ({ phase0: 215 * DEG, ship: leoShip(), bodies: [] }),
  },
  {
    id: "orbit:cleanup",
    title: "Clean up debris",
    brief:
      "Five dead pieces share your 600 km neighbourhood. Fly within 30 km of each at under 80 m/s relative speed to net it. Phasing is the trick: a lower orbit is faster and lets you catch up.",
    hint: "To catch something ahead, drop to a lower orbit (shorter period), then come back up. Budget 1.3 km/s.",
    dvBudget: 1.3,
    difficulty: 3,
    setup: () => ({
      phase0: 0,
      ship: leoShip(600, 0),
      bodies: [
        { id: "d1", name: "Rocket body", r: R_EARTH + 610, angle0: 0.45, dir: 1 },
        { id: "d2", name: "Dead sat", r: R_EARTH + 585, angle0: 1.3, dir: 1 },
        { id: "d3", name: "Fragment", r: R_EARTH + 640, angle0: 2.5, dir: 1 },
        { id: "d4", name: "Panel", r: R_EARTH + 560, angle0: 3.9, dir: 1 },
        { id: "d5", name: "Dead sat", r: R_EARTH + 615, angle0: 5.2, dir: 1 },
      ],
    }),
  },
  {
    id: "orbit:slingshot",
    title: "Slingshot past the Moon",
    brief:
      "You are already on a lunar-bound trajectory. Use a small correction (≤ 0.25 km/s) so you swing close behind the Moon and leave with at least +0.35 km²/s² more orbital energy, a free speed-up from the Moon's motion.",
    hint: "Pass the Moon on its trailing side (behind it, as it moves along its orbit) to gain energy; passing in front slows you down.",
    dvBudget: 0.25,
    difficulty: 3,
    setup: () => slingshotSetup(),
  },
];

/**
 * Start state for the slingshot: a trans-lunar coast, 5 h after injection, that would pass the Moon too far away
 * (~15,000 km) to gain much. A small correction brings you close behind the Moon. Computed by simulation so the
 * numbers stay consistent with the physics.
 */
export function slingshotSetup() {
  const phase0 = 100 * DEG;
  const skip = 5 * 3600;
  const world = createEarthMoonWorld(phase0);
  const att = makeAttractors(2);
  const c = circularState(R_EARTH + LEO, 0);
  const dv = hohmann(R_EARTH + LEO, A_MOON).dv1;
  const sp = Math.hypot(c.vx, c.vy);
  const ship = createShip(c.x, c.y, c.vx * (1 + dv / sp), c.vy * (1 + dv / sp), 0);
  stepShip(ship, { ...DEFAULT_SHIP, dvBudget: 0 }, 0, world, att, skip);
  ship.t = 0;
  ship.dvUsed = 0;
  ship.heading = Math.atan2(ship.vy, ship.vx);
  return { phase0: phase0 + N_MOON * skip, ship, bodies: [] as CircularBody[] };
}

export function createMission(def: MissionDef): MissionRuntime {
  const s = def.setup();
  const world = createEarthMoonWorld(s.phase0);
  return {
    def,
    world,
    cfg: { ...DEFAULT_SHIP, dvBudget: def.dvBudget },
    ship: s.ship,
    bodies: s.bodies,
    captured: {},
    status: "running",
    progress: "",
    mem: { minMoon: Infinity, eIn: NaN, eOut: NaN, inside: 0, hold: 0 },
    dockReady: false,
    dockDone: false,
    reason: "",
  };
}

const tmp = { x: 0, y: 0, vx: 0, vy: 0 };
const mp = { x: 0, y: 0 };

/** Evaluate mission rules once per frame (cheap). */
export function updateMission(m: MissionRuntime) {
  if (m.status !== "running") return;
  const ship = m.ship;
  if (!ship.alive) {
    m.status = "failed";
    m.reason = ship.crashedInto === 1 ? "Crashed into the Moon." : "Crashed into Earth.";
    return;
  }
  m.world.moonPos(ship.t, mp);
  const dMoon = Math.hypot(ship.x - mp.x, ship.y - mp.y);
  m.mem.minMoon = Math.min(m.mem.minMoon, dMoon);
  const dvLeft = m.cfg.dvBudget - ship.dvUsed;

  switch (m.def.id) {
    case "orbit:reach-moon": {
      m.progress = `Moon surface distance ${Math.max(0, dMoon - R_MOON).toLocaleString("en-US", { maximumFractionDigits: 0 })} km (goal < 5,000)`;
      if (dMoon - R_MOON < 5000) done(m, "Within 5,000 km of the Moon!");
      break;
    }
    case "orbit:hohmann-moon": {
      m.progress = `Moon surface distance ${Math.max(0, dMoon - R_MOON).toLocaleString("en-US", { maximumFractionDigits: 0 })} km (goal < 8,000), Δv used ${ship.dvUsed.toFixed(2)} / 3.25 km/s`;
      if (dMoon - R_MOON < 8000) done(m, `Arrived using ${ship.dvUsed.toFixed(2)} km/s.`);
      else if (dvLeft <= 1e-6 && ship.t > 3600) {
        const o = orbitAboutEarth(ship);
        if (o.bound && o.apoapsis < A_MOON * 0.5) fail(m, "Out of Δv before reaching a lunar trajectory.");
      }
      break;
    }
    case "orbit:geo-sat": {
      const o = orbitAboutEarth(ship);
      const r = Math.hypot(ship.x, ship.y);
      const ok = o.bound && o.e < 0.01 && Math.abs(r - 42164) < 400;
      m.mem.hold = ok ? m.mem.hold + 1 : 0;
      m.progress = `Orbit ${Math.round(o.periapsis - R_EARTH).toLocaleString("en-US")} × ${Number.isFinite(o.apoapsis) ? Math.round(o.apoapsis - R_EARTH).toLocaleString("en-US") : "∞"} km (goal 35,786 circular)`;
      if (ok && m.mem.hold > 120) done(m, "Geostationary orbit achieved: period one sidereal day.");
      break;
    }
    case "orbit:dock-iss": {
      const iss = m.bodies[0];
      circularBodyAt(iss, ship.t, tmp);
      const d = Math.hypot(ship.x - tmp.x, ship.y - tmp.y);
      const rv = Math.hypot(ship.vx - tmp.vx, ship.vy - tmp.vy) * 1000;
      m.progress = m.dockDone
        ? "Docked."
        : `Station range ${d.toFixed(0)} km, relative speed ${rv.toFixed(0)} m/s (docking starts under 3 km and 40 m/s)`;
      if (!m.dockDone && d < 3 && rv < 40) m.dockReady = true;
      if (m.dockDone) done(m, "Docked with the station!");
      break;
    }
    case "orbit:cleanup": {
      let got = 0;
      for (const b of m.bodies) {
        if (m.captured[b.id]) {
          got++;
          continue;
        }
        circularBodyAt(b, ship.t, tmp);
        const d = Math.hypot(ship.x - tmp.x, ship.y - tmp.y);
        const rv = Math.hypot(ship.vx - tmp.vx, ship.vy - tmp.vy) * 1000;
        if (d < 30 && rv < 80) {
          m.captured[b.id] = true;
          got++;
        }
      }
      m.progress = `Debris netted: ${got} / ${m.bodies.length}`;
      if (got === m.bodies.length) done(m, "All debris removed!");
      else if (dvLeft <= 1e-6 && ship.t > 600) fail(m, "Out of Δv with debris remaining.");
      break;
    }
    case "orbit:slingshot": {
      const att = SLING_ATT;
      m.world.attractors(ship.t, att);
      const eNow = energyAbout(ship, att[0]);
      const ph = m.mem;
      if (ph.inside === 0 && dMoon < 150000) {
        ph.inside = 1;
        ph.eIn = eNow;
      }
      if (ph.inside === 1 && dMoon > 150000 && ph.minMoon < R_MOON + 12000) {
        ph.inside = 2;
        ph.eOut = eNow;
      }
      const gain = ph.inside === 2 ? ph.eOut - ph.eIn : NaN;
      m.progress =
        ph.inside === 0
          ? "Coasting toward the Moon. Adjust your course (≤ 0.25 km/s)."
          : ph.inside === 1
            ? `Encounter: ${Math.max(0, dMoon - R_MOON).toFixed(0)} km above the surface. Pass behind the Moon!`
            : `Energy change ${gain >= 0 ? "+" : ""}${gain.toFixed(2)} km²/s² (goal +0.35)`;
      if (ph.inside === 2) {
        if (gain >= 0.35) done(m, `Gravity assist: +${gain.toFixed(2)} km²/s² of orbital energy!`);
        else fail(m, `Flyby energy change only ${gain.toFixed(2)} km²/s² (needed +0.35). Pass closer, behind the Moon.`);
      } else if (ph.inside === 1 || ph.inside === 0) {
        if (ship.t > 12 * 86400) fail(m, "Missed the Moon entirely.");
      }
      break;
    }
  }
  void TAU;
  void orbit2D;
  void orbitalPeriod;
  void altitude;
}

const SLING_ATT = makeAttractors(2);

function done(m: MissionRuntime, why: string) {
  m.status = "complete";
  m.reason = why;
}
function fail(m: MissionRuntime, why: string) {
  m.status = "failed";
  m.reason = why;
}
