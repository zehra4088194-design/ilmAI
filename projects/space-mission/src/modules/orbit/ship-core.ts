/**
 * Generic 2D "spaceship in gravity" core. Unit-agnostic: pass any consistent set of units
 * (km, km/s, s for Earth–Moon; world px for the Apsis sandbox). Allocation-free in the hot loop.
 *
 * Gravity is a sum of point attractors given by `gm` (G*M in the chosen units). The ship is a test
 * mass: it feels the attractors but never moves them (the Moon follows a prescribed orbit).
 */

export type Attractor = {
  x: number;
  y: number;
  /** G*M in the world's units. */
  gm: number;
  /** Surface radius: touching it ends the flight (crash / landing). */
  radius: number;
  /** Atmosphere height above the surface (0 = none). Entering it sets ship.atmo. */
  atmo: number;
  /** Plummer softening length. 0 for real planets; the sandbox uses its own SOFT. */
  soft: number;
  /** Velocity of the attractor (for impact-speed accounting). */
  vx: number;
  vy: number;
  /**
   * Set to 1 when the frame origin (e.g. Earth) is itself pulled by this attractor: adds the indirect term
   * -gm * r/|r|^3 so a geocentric frame sees only the tidal difference (otherwise LEO orbits would be
   * spuriously perturbed by the full lunar pull on the ship alone).
   */
  ind?: number;
};

export type World = {
  /** Fill `out` (pre-allocated, length >= count) with attractor states at time t; return how many. */
  attractors(t: number, out: Attractor[]): number;
  readonly maxAttractors: number;
};

export type ShipConfig = {
  /** Acceleration at full throttle, units/s^2. */
  thrustAccel: number;
  /** Delta-v budget, units/s (the "fuel"). */
  dvBudget: number;
  /** Rotation rate, rad per real second. */
  turnRate: number;
};

export type Ship = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number; // rad, 0 = +x, counter-clockwise positive
  t: number; // simulation time, s
  throttle: number; // 0..1 as applied in the last step
  dvUsed: number;
  alive: boolean;
  /** Index of the attractor that destroyed the ship, or -1. */
  crashedInto: number;
  /** Speed at impact (units/s). */
  impactSpeed: number;
  /** Index of the attractor whose atmosphere the ship is in, or -1. */
  atmo: number;
  /** Altitude over that attractor (km in Earth–Moon use). */
  atmoAlt: number;
  /** Autopilot-style attitude hold. */
  sas: "off" | "prograde" | "retrograde";
};

export type ShipInput = {
  /** -1..1: +1 = turn left (counter-clockwise), A / ArrowLeft. */
  turn: number;
  /** 0..1 */
  throttle: number;
};

export function createShip(x: number, y: number, vx: number, vy: number, heading = 0): Ship {
  return {
    x,
    y,
    vx,
    vy,
    heading,
    t: 0,
    throttle: 0,
    dvUsed: 0,
    alive: true,
    crashedInto: -1,
    impactSpeed: 0,
    atmo: -1,
    atmoAlt: 0,
    sas: "off",
  };
}

export function makeAttractors(n: number): Attractor[] {
  const a: Attractor[] = [];
  for (let i = 0; i < n; i++) a.push({ x: 0, y: 0, gm: 0, radius: 0, atmo: 0, soft: 0, vx: 0, vy: 0 });
  return a;
}

const DEFAULT_ETA = 0.02; // fraction of the local dynamical time per step

/** Dynamical time ~ sqrt(r^3/gm) of the nearest strong attractor, used for adaptive steps. */
function dynTime(sx: number, sy: number, att: Attractor[], n: number): number {
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const a = att[i];
    const dx = a.x - sx,
      dy = a.y - sy;
    const r2 = dx * dx + dy * dy + a.soft * a.soft;
    const r = Math.sqrt(r2);
    const tau = Math.sqrt((r2 * r) / a.gm);
    if (tau < best) best = tau;
  }
  return best;
}

type Acc = { ax: number; ay: number };

function accel(
  sx: number,
  sy: number,
  att: Attractor[],
  n: number,
  thrustAx: number,
  thrustAy: number,
  out: Acc,
) {
  let ax = thrustAx,
    ay = thrustAy;
  for (let i = 0; i < n; i++) {
    const a = att[i];
    const dx = a.x - sx,
      dy = a.y - sy;
    const r2 = dx * dx + dy * dy + a.soft * a.soft;
    const inv = a.gm / (r2 * Math.sqrt(r2));
    ax += dx * inv;
    ay += dy * inv;
    if (a.ind) {
      const o2 = a.x * a.x + a.y * a.y;
      const oi = a.gm / (o2 * Math.sqrt(o2));
      ax -= a.x * oi;
      ay -= a.y * oi;
    }
  }
  out.ax = ax;
  out.ay = ay;
}

const A1: Acc = { ax: 0, ay: 0 };
const A2: Acc = { ax: 0, ay: 0 };
const A3: Acc = { ax: 0, ay: 0 };
const A4: Acc = { ax: 0, ay: 0 };

/** Apply SAS attitude hold: point the nose along/against the velocity, rate-limited. */
export function applySas(ship: Ship, cfg: ShipConfig, realDt: number) {
  if (ship.sas === "off") return;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp < 1e-9) return;
  let target = Math.atan2(ship.vy, ship.vx);
  if (ship.sas === "retrograde") target += Math.PI;
  let d = target - ship.heading;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const maxStep = cfg.turnRate * 1.6 * realDt;
  ship.heading += Math.max(-maxStep, Math.min(maxStep, d));
}

export function rotateShip(ship: Ship, cfg: ShipConfig, turn: number, realDt: number) {
  if (turn !== 0) ship.sas = "off";
  ship.heading += turn * cfg.turnRate * realDt;
  if (ship.heading > Math.PI) ship.heading -= 2 * Math.PI;
  else if (ship.heading < -Math.PI) ship.heading += 2 * Math.PI;
}

/**
 * Advance the ship by `simDt` simulated seconds using adaptive RK4 sub-steps.
 * Thrust is held constant over the call (heading changes only between calls), which matches how a
 * player steers. Returns the number of sub-steps used.
 */
export function stepShip(
  ship: Ship,
  cfg: ShipConfig,
  throttleIn: number,
  world: World,
  att: Attractor[],
  simDt: number,
  eta = DEFAULT_ETA,
): number {
  if (!ship.alive || simDt <= 0) return 0;
  let remaining = simDt;
  let steps = 0;
  const dvLeft = cfg.dvBudget - ship.dvUsed;
  let throttle = dvLeft > 1e-12 ? Math.max(0, Math.min(1, throttleIn)) : 0;
  ship.throttle = throttle;
  const ch = Math.cos(ship.heading),
    sh = Math.sin(ship.heading);

  while (remaining > 1e-9 && steps < 4000) {
    let n = world.attractors(ship.t, att);
    let h = Math.min(remaining, eta * dynTime(ship.x, ship.y, att, n));
    if (h < 1e-6) h = Math.min(remaining, 1e-6);
    // Do not overspend the delta-v budget inside a step.
    if (throttle > 0) {
      const left = cfg.dvBudget - ship.dvUsed;
      const want = cfg.thrustAccel * throttle * h;
      if (want >= left) {
        h = Math.max(1e-9, left / (cfg.thrustAccel * throttle));
        if (h > remaining) h = remaining;
      }
    }
    const tax = ch * cfg.thrustAccel * throttle;
    const tay = sh * cfg.thrustAccel * throttle;

    // RK4 on (x, v) with attractors evaluated at the matching times (Moon moves).
    const x0 = ship.x,
      y0 = ship.y,
      vx0 = ship.vx,
      vy0 = ship.vy;
    accel(x0, y0, att, n, tax, tay, A1);
    const k1x = vx0,
      k1y = vy0,
      l1x = A1.ax,
      l1y = A1.ay;
    n = world.attractors(ship.t + h / 2, att);
    accel(x0 + (k1x * h) / 2, y0 + (k1y * h) / 2, att, n, tax, tay, A2);
    const k2x = vx0 + (l1x * h) / 2,
      k2y = vy0 + (l1y * h) / 2,
      l2x = A2.ax,
      l2y = A2.ay;
    accel(x0 + (k2x * h) / 2, y0 + (k2y * h) / 2, att, n, tax, tay, A3);
    const k3x = vx0 + (l2x * h) / 2,
      k3y = vy0 + (l2y * h) / 2,
      l3x = A3.ax,
      l3y = A3.ay;
    n = world.attractors(ship.t + h, att);
    accel(x0 + k3x * h, y0 + k3y * h, att, n, tax, tay, A4);
    const k4x = vx0 + l3x * h,
      k4y = vy0 + l3y * h,
      l4x = A4.ax,
      l4y = A4.ay;
    ship.x = x0 + ((k1x + 2 * k2x + 2 * k3x + k4x) * h) / 6;
    ship.y = y0 + ((k1y + 2 * k2y + 2 * k3y + k4y) * h) / 6;
    ship.vx = vx0 + ((l1x + 2 * l2x + 2 * l3x + l4x) * h) / 6;
    ship.vy = vy0 + ((l1y + 2 * l2y + 2 * l3y + l4y) * h) / 6;
    ship.t += h;
    remaining -= h;
    steps++;
    if (throttle > 0) {
      ship.dvUsed += cfg.thrustAccel * throttle * h;
      if (ship.dvUsed >= cfg.dvBudget - 1e-12) {
        ship.dvUsed = cfg.dvBudget;
        throttle = 0;
        ship.throttle = 0;
      }
    }

    // Surface contact / atmosphere bookkeeping at the new position.
    n = world.attractors(ship.t, att);
    ship.atmo = -1;
    for (let i = 0; i < n; i++) {
      const a = att[i];
      const d = Math.hypot(ship.x - a.x, ship.y - a.y);
      if (d <= a.radius) {
        ship.alive = false;
        ship.crashedInto = i;
        ship.impactSpeed = Math.hypot(ship.vx - a.vx, ship.vy - a.vy);
        return steps;
      }
      if (a.atmo > 0 && d <= a.radius + a.atmo) {
        ship.atmo = i;
        ship.atmoAlt = d - a.radius;
      }
    }
  }
  return steps;
}

export type Prediction = {
  /** Interleaved x,y path samples in world units (length = 2 * count). */
  path: Float64Array;
  count: number;
  /** Simulated seconds covered. */
  span: number;
  /** Closest approach to each tracked attractor (index = attractor index). */
  closest: { dist: number; t: number; x: number; y: number; sx: number; sy: number }[];
  crash: boolean;
  /** Where the path ended: collided with attractor index or -1. */
  crashedInto: number;
};

/**
 * Forward-propagate a COPY of the ship with no thrust (coasting) and sample the path.
 * Sampling is angular-resolution based so near-Earth bends stay smooth while distant legs stay cheap.
 */
export function predictTrajectory(
  ship: Ship,
  cfg: ShipConfig,
  world: World,
  att: Attractor[],
  opts: { maxSpan: number; maxPoints?: number; trackAttractors?: number },
  out?: Prediction,
): Prediction {
  const maxPoints = opts.maxPoints ?? 1200;
  const track = opts.trackAttractors ?? world.maxAttractors;
  const res: Prediction =
    out && out.path.length >= maxPoints * 2
      ? out
      : {
          path: new Float64Array(maxPoints * 2),
          count: 0,
          span: 0,
          closest: [],
          crash: false,
          crashedInto: -1,
        };
  res.count = 0;
  res.crash = false;
  res.crashedInto = -1;
  res.closest.length = 0;
  for (let i = 0; i < track; i++) res.closest.push({ dist: Infinity, t: 0, x: 0, y: 0, sx: 0, sy: 0 });

  const probe: Ship = { ...ship, alive: true, throttle: 0 };
  const t0 = probe.t;
  // Sample every ~1/90 of the local dynamical time: smooth in LEO, sparse on far legs. The path stops when
  // `maxPoints` is reached, so callers pick `maxSpan` ~ 1.2 orbits (or a few days for lunar legs).
  let t = 0;
  const lastX = probe.x,
    lastY = probe.y;
  res.path[0] = lastX;
  res.path[1] = lastY;
  res.count = 1;
  const cfgNoFuel: ShipConfig = { ...cfg, dvBudget: 0 };
  while (t < opts.maxSpan && res.count < maxPoints && probe.alive) {
    const n0 = world.attractors(probe.t, att);
    const tau = dynTime(probe.x, probe.y, att, n0);
    const slice = Math.min(opts.maxSpan - t, Math.max(tau * 0.07, 1));
    stepShip(probe, cfgNoFuel, 0, world, att, slice, 0.05);
    t += slice;
    res.path[res.count * 2] = probe.x;
    res.path[res.count * 2 + 1] = probe.y;
    res.count++;
    const n = world.attractors(probe.t, att);
    for (let i = 0; i < track && i < n; i++) {
      const d = Math.hypot(probe.x - att[i].x, probe.y - att[i].y);
      const c = res.closest[i];
      if (d < c.dist) {
        c.dist = d;
        c.t = probe.t - t0;
        c.x = att[i].x;
        c.y = att[i].y;
        c.sx = probe.x;
        c.sy = probe.y;
      }
    }
  }
  res.span = t;
  if (!probe.alive) {
    res.crash = true;
    res.crashedInto = probe.crashedInto;
  }
  return res;
}

/** Specific orbital energy relative to one attractor (units^2/s^2), for assist accounting. */
export function energyAbout(ship: Ship, a: Attractor): number {
  const r = Math.hypot(ship.x - a.x, ship.y - a.y);
  return (ship.vx * ship.vx + ship.vy * ship.vy) / 2 - a.gm / r;
}

export function dvRemaining(ship: Ship, cfg: ShipConfig): number {
  return Math.max(0, cfg.dvBudget - ship.dvUsed);
}
