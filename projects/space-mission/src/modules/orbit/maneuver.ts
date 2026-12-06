import { A_MOON, MU_EARTH, N_MOON, R_EARTH, R_MOON, TAU } from "./constants.ts";
import { orbitAboutEarth, newEarthMoonAttractors, type EarthMoonWorld } from "./earth-moon.ts";
import { circularSpeed, orbit2D, visViva, wrapPi, type Orbit2D } from "./kepler.ts";
import { predictTrajectory, stepShip, type Ship, type ShipConfig } from "./ship-core.ts";

// ---------- closed-form helpers ----------

/** Classical Hohmann transfer between circular orbits of radius r1 -> r2. */
export function hohmann(r1: number, r2: number, mu = MU_EARTH) {
  const at = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1),
    v2 = Math.sqrt(mu / r2);
  const vt1 = visViva(r1, at, mu),
    vt2 = visViva(r2, at, mu);
  return {
    dv1: vt1 - v1, // signed: + prograde
    dv2: v2 - vt2,
    total: Math.abs(vt1 - v1) + Math.abs(v2 - vt2),
    tof: Math.PI * Math.sqrt((at * at * at) / mu),
  };
}

/** Delta-v for an Earth orbit at radius r1 to reach an apogee of r2 (first burn only). */
export const transferBurn = (r1: number, r2: number) => hohmann(r1, r2).dv1;

/** Time until `which` apsis for a bound orbit, seconds (0 if essentially there). */
export function timeToApsis(o: Orbit2D, which: "peri" | "apo", mu = MU_EARTH): number {
  if (!o.bound) return Infinity;
  const n = Math.sqrt(mu / (o.a * o.a * o.a));
  const nu = o.h >= 0 ? o.nu : -o.nu;
  const E = 2 * Math.atan2(Math.sqrt(1 - o.e) * Math.sin(nu / 2), Math.sqrt(1 + o.e) * Math.cos(nu / 2));
  let M = E - o.e * Math.sin(E);
  M = ((M % TAU) + TAU) % TAU;
  const target = which === "peri" ? 0 : Math.PI;
  let dM = (target - M) % TAU;
  if (dM < 0) dM += TAU;
  return dM / n;
}

/** Wait until phase angle `phi(t) = phiNow + rate*t` equals `phiReq` (mod 2π), for rate != 0. */
export function windowWait(phiNow: number, phiReq: number, rate: number): number {
  const period = TAU / Math.abs(rate);
  let t = (phiReq - phiNow) / rate;
  t = ((t % period) + period) % period;
  return t;
}

// ---------- maneuver nodes + autopilot ----------

export type NodeKind =
  /** Burn centred on absolute sim time `t` for signed delta-v `dv` (+ prograde). */
  | { kind: "fixed"; t: number; dv: number }
  /** At the given apsis (or asap), raise/lower the OPPOSITE apsis to radius `radius`. */
  | { kind: "setOpposite"; when: "peri" | "apo" | "asap"; radius: number }
  /** At the given apsis (or asap), make the orbit circular. */
  | { kind: "circularize"; when: "peri" | "apo" | "asap" };

export type ManeuverNode = NodeKind & {
  label: string;
  /** runtime */
  armed?: boolean;
  burning?: boolean;
  dvTarget?: number;
  burned?: number;
  tStart?: number;
  done?: boolean;
};

export type Autopilot = {
  nodes: ManeuverNode[];
  index: number;
  /** Seconds of sim time until the current node's burn starts (Infinity if none / unknown). */
  timeToBurn: number;
  status: string;
  active: boolean;
};

export const newAutopilot = (nodes: ManeuverNode[] = []): Autopilot => ({
  nodes,
  index: 0,
  timeToBurn: Infinity,
  status: nodes.length ? "armed" : "idle",
  active: nodes.length > 0,
});

/**
 * Drive the ship along its maneuver nodes. Returns the throttle (0..1) to apply for the NEXT simDt seconds
 * and steers the ship (rate-limited via SAS in the live game, snapped when `snap` is true for planning).
 * Mutates `ap` and `ship.sas` / `ship.heading`. Allocation-free after the first call per node.
 */
export function autopilotThrottle(
  ap: Autopilot,
  ship: Ship,
  cfg: ShipConfig,
  simDt: number,
  snap = false,
): number {
  if (!ap.active || ap.index >= ap.nodes.length) {
    ap.active = false;
    ap.timeToBurn = Infinity;
    if (ap.nodes.length) ap.status = "complete";
    return 0;
  }
  const node = ap.nodes[ap.index];
  const o = orbitAboutEarth(ship);
  const a = cfg.thrustAccel;

  if (!node.armed) {
    // Work out burn size and timing.
    if (node.kind === "fixed") {
      node.dvTarget = node.dv;
      node.tStart = node.t - Math.abs(node.dv) / a / 2;
    } else {
      const r = Math.hypot(ship.x, ship.y);
      const circularish = !o.bound || o.e < 0.0015 || node.when === "asap";
      let rAps: number, vAps: number, wait: number;
      if (circularish) {
        rAps = r;
        vAps = Math.hypot(ship.vx, ship.vy);
        wait = 0;
      } else {
        rAps = node.when === "peri" ? o.periapsis : o.apoapsis;
        vAps = visViva(rAps, o.a);
        wait = timeToApsis(o, node.when as "peri" | "apo");
      }
      const targetR = node.kind === "circularize" ? rAps : node.radius;
      const aNew = (rAps + targetR) / 2;
      // For a circular start the "other apsis" radius is relative to the current point (burn is tangential).
      const vNew = visViva(rAps, aNew);
      node.dvTarget = vNew - vAps;
      node.tStart = ship.t + wait - Math.abs(node.dvTarget) / a / 2;
    }
    node.armed = true;
    node.burned = 0;
  }
  const dvT = node.dvTarget ?? 0;
  const dir = dvT >= 0 ? 1 : -1;
  const tStart = node.tStart ?? ship.t;
  ap.timeToBurn = Math.max(0, tStart - ship.t);

  // Attitude: point along (or against) the velocity.
  const spd = Math.hypot(ship.vx, ship.vy) || 1;
  const want = Math.atan2(ship.vy, ship.vx) + (dir > 0 ? 0 : Math.PI);
  if (snap) {
    ship.heading = want;
  } else {
    ship.sas = dir > 0 ? "prograde" : "retrograde";
  }
  const err = Math.abs(wrapPi(want - ship.heading));
  void spd;

  if (!node.burning) {
    if (ship.t + 1e-9 >= tStart) {
      if (err < 0.09 || snap) node.burning = true;
      else {
        ap.status = "aligning";
        return 0;
      }
    } else {
      ap.status = `burn in ${Math.max(0, Math.round(tStart - ship.t))} s`;
      return 0;
    }
  }
  // Burning
  const remaining = Math.abs(dvT) - (node.burned ?? 0);
  if (remaining <= 1e-7) {
    node.done = true;
    node.burning = false;
    ap.index++;
    ap.status = ap.index >= ap.nodes.length ? "complete" : "next burn armed";
    if (ap.index >= ap.nodes.length) ap.active = false;
    return 0;
  }
  const throttle = Math.min(1, remaining / (a * Math.max(simDt, 1e-6)));
  node.burned = (node.burned ?? 0) + a * throttle * simDt;
  ap.status = `burning ${((node.burned ?? 0) * 1000).toFixed(0)} / ${(Math.abs(dvT) * 1000).toFixed(0)} m/s`;
  return throttle;
}

// ---------- planners ----------

export type Plan = {
  nodes: ManeuverNode[];
  dvTotal: number;
  /** Seconds until the first burn (centre), from the planning time. */
  waitFirst: number;
  tof: number;
  summary: string[];
  /** Predicted closest approach to the target body (km), when relevant. */
  missKm?: number;
};

/** Circularize at the next apoapsis or periapsis. */
export function planCircularize(ship: Ship, cfg: ShipConfig, when: "peri" | "apo"): Plan | null {
  const o = orbitAboutEarth(ship);
  if (!o.bound) return null;
  const rAps = when === "peri" ? o.periapsis : o.apoapsis;
  if (rAps < R_EARTH + 120) return null;
  const dv = Math.abs(circularSpeed(rAps) - visViva(rAps, o.a));
  return {
    nodes: [{ kind: "circularize", when, label: `Circularize at ${when === "peri" ? "periapsis" : "apoapsis"}` }],
    dvTotal: dv,
    waitFirst: timeToApsis(o, when),
    tof: 0,
    summary: [`Circularize at next ${when === "peri" ? "periapsis" : "apoapsis"}: Δv ${(dv * 1000).toFixed(0)} m/s`],
  };
}

/** Raise or lower the orbit to a circular one at radius `r2` with a two-burn Hohmann transfer. */
export function planHohmannTo(ship: Ship, cfg: ShipConfig, r2: number, label = "target orbit"): Plan | null {
  const o = orbitAboutEarth(ship);
  if (!o.bound) return null;
  const circ = o.e < 0.0015;
  const r1 = circ ? Math.hypot(ship.x, ship.y) : o.periapsis;
  const going = r2 >= r1 ? "up" : "down";
  const h = hohmann(r1, r2);
  const first: ManeuverNode = circ
    ? { kind: "setOpposite", when: "asap", radius: r2, label: `Hohmann burn 1 (${going})` }
    : { kind: "setOpposite", when: "peri", radius: r2, label: `Hohmann burn 1 at periapsis` };
  const second: ManeuverNode = {
    kind: "circularize",
    when: going === "up" ? "apo" : "peri",
    label: `Hohmann burn 2: circularize at ${label}`,
  };
  return {
    nodes: [first, second],
    dvTotal: h.total,
    waitFirst: circ ? 0 : timeToApsis(o, "peri"),
    tof: h.tof,
    summary: [
      `Burn 1: ${h.dv1 >= 0 ? "prograde" : "retrograde"} ${(Math.abs(h.dv1) * 1000).toFixed(0)} m/s`,
      `Coast ${(h.tof / 3600).toFixed(h.tof > 36000 ? 1 : 2)} h`,
      `Burn 2: ${h.dv2 >= 0 ? "prograde" : "retrograde"} ${(Math.abs(h.dv2) * 1000).toFixed(0)} m/s`,
    ],
  };
}

// ----- rendezvous with a circular target (ISS etc.) -----

export type CircularTarget = { r: number; angleNow: number; omega: number /* rad/s, signed */ };

/**
 * Coplanar Hohmann rendezvous: wait for the phase window, burn to the target radius, circularize on arrival.
 * Chaser must be on a (near-)circular counter-clockwise orbit.
 */
export function planRendezvous(ship: Ship, cfg: ShipConfig, target: CircularTarget): Plan | null {
  const o = orbitAboutEarth(ship);
  if (!o.bound || o.e > 0.01 || o.h < 0) return null;
  const r1 = Math.hypot(ship.x, ship.y);
  const h = hohmann(r1, target.r);
  const w1 = Math.sqrt(MU_EARTH / (r1 * r1 * r1));
  // Phase angle: target ahead of the ship by phi.
  const shipAng = Math.atan2(ship.y, ship.x);
  const phiNow = wrapPi(target.angleNow - shipAng);
  const phiReq = wrapPi(Math.PI - target.omega * h.tof);
  // Desired phase at departure. Note: moving to a higher orbit needs the target ahead by > 0; lower: behind.
  const rate = target.omega - w1;
  if (Math.abs(rate) < 1e-9) return null; // same orbit already
  const wait = windowWait(phiNow, phiReq, rate);
  const tBurn = ship.t + wait;
  const nodes: ManeuverNode[] = [
    { kind: "fixed", t: tBurn, dv: h.dv1, label: "Rendezvous burn 1 (transfer)" },
    { kind: "circularize", when: target.r >= r1 ? "apo" : "peri", label: "Rendezvous burn 2 (match orbit)" },
  ];
  return {
    nodes,
    dvTotal: h.total,
    waitFirst: wait,
    tof: h.tof,
    summary: [
      `Wait ${(wait / 3600).toFixed(1)} h for the phase window`,
      `Burn 1: ${(Math.abs(h.dv1) * 1000).toFixed(0)} m/s ${h.dv1 >= 0 ? "prograde" : "retrograde"}`,
      `Coast ${(h.tof / 60).toFixed(0)} min, burn 2: ${(Math.abs(h.dv2) * 1000).toFixed(0)} m/s`,
    ],
  };
}

// ----- trans-lunar injection by simulation -----

function applyAndRun(
  base: Ship,
  cfg: ShipConfig,
  world: EarthMoonWorld,
  tBurn: number,
  dv: number,
  horizon: number,
): { miss: number; tMiss: number; peri: number } {
  const att = newEarthMoonAttractors();
  const s: Ship = { ...base };
  const ap = newAutopilot([{ kind: "fixed", t: tBurn, dv, label: "TLI" }]);
  const big: ShipConfig = { ...cfg, dvBudget: 1e9 };
  // coast to burn start, then burn with the same autopilot the live game uses
  const tStart = tBurn - Math.abs(dv) / cfg.thrustAccel / 2;
  if (tStart > s.t) stepShip(s, big, 0, world, att, tStart - s.t, 0.03);
  let guard = 0;
  while (ap.active && guard++ < 20000) {
    const dt = 2;
    const th = autopilotThrottle(ap, s, big, dt, true);
    stepShip(s, big, th, world, att, dt, 0.03);
    if (!s.alive) return { miss: Infinity, tMiss: 0, peri: 0 };
  }
  const pred = predictTrajectory(s, big, world, att, { maxSpan: horizon, maxPoints: 4000, trackAttractors: 2 });
  const c = pred.closest[1];
  return { miss: c.dist, tMiss: c.t, peri: orbit2D(s.x, s.y, s.vx, s.vy, MU_EARTH).periapsis };
}

export type MoonPlanOptions = {
  /** Desired closest approach (distance from Moon's centre, km). */
  aimKm?: number;
};

/**
 * Plan a trans-lunar Hohmann-style injection from a circular counter-clockwise Earth orbit: analytic window and
 * burn size, refined by simulating the actual two-attractor trajectory (burn timing +/- and Δv +/-).
 */
export function planMoonTransfer(
  ship: Ship,
  cfg: ShipConfig,
  world: EarthMoonWorld,
  opts: MoonPlanOptions = {},
): Plan | null {
  const o = orbitAboutEarth(ship);
  if (!o.bound || o.e > 0.02 || o.h < 0) return null;
  const aim = opts.aimKm ?? R_MOON + 3500;
  const r1 = Math.hypot(ship.x, ship.y);
  const h = hohmann(r1, A_MOON);
  const w1 = Math.sqrt(MU_EARTH / (r1 * r1 * r1));
  const shipAng = Math.atan2(ship.y, ship.x);
  const phiNow = wrapPi(world.moonAngle(ship.t) - shipAng);
  const phiReq = wrapPi(Math.PI - N_MOON * h.tof);
  const wait = windowWait(phiNow, phiReq, N_MOON - w1);
  const tCentre = ship.t + wait;

  // Evaluate cost: distance from Moon centre should be near `aim` and pass periapsis around the Earth must stay high.
  const horizon = h.tof * 1.6 + 86400;
  const cost = (dt: number, dvScale: number) => {
    const r = applyAndRun(ship, cfg, world, tCentre + dt, h.dv1 * dvScale, horizon);
    return { c: Math.abs(r.miss - aim) + (r.miss === Infinity ? 1e9 : 0), r };
  };
  let best = { dt: 0, k: 1, ...cost(0, 1) };
  // coarse grid in timing, then refine; timing is by far the most sensitive knob
  for (const dt of [-1800, -1200, -800, -500, -300, -150, 0, 150, 300, 500, 800, 1200, 1800]) {
    for (const k of [0.996, 1, 1.004]) {
      const c = cost(dt, k);
      if (c.c < best.c) best = { dt, k, ...c };
    }
  }
  let stepT = 120,
    stepK = 0.0015;
  for (let it = 0; it < 14; it++) {
    let improved = false;
    for (const [ddt, dk] of [
      [stepT, 0],
      [-stepT, 0],
      [0, stepK],
      [0, -stepK],
    ] as const) {
      const c = cost(best.dt + ddt, best.k + dk);
      if (c.c < best.c) {
        best = { dt: best.dt + ddt, k: best.k + dk, ...c };
        improved = true;
      }
    }
    if (!improved) {
      stepT /= 2;
      stepK /= 2;
    }
  }
  const dv = h.dv1 * best.k;
  const tBurn = tCentre + best.dt;
  return {
    nodes: [{ kind: "fixed", t: tBurn, dv, label: "Trans-lunar injection" }],
    dvTotal: Math.abs(dv),
    waitFirst: tBurn - ship.t,
    tof: best.r.tMiss,
    missKm: best.r.miss,
    summary: [
      `Wait ${(Math.max(0, tBurn - ship.t) / 3600).toFixed(1)} h for the Moon window`,
      `Burn ${(Math.abs(dv) * 1000).toFixed(0)} m/s prograde`,
      `Coast ~${(best.r.tMiss / 86400).toFixed(1)} d, passes ${(best.r.miss - R_MOON).toFixed(0)} km above the surface`,
    ],
  };
}

