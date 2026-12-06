import { ATMO_TOP, G0, MU_EARTH, R_EARTH } from "./constants.ts";
import { airDensity, speedOfSound } from "./atmosphere.ts";
import { circularSpeed, orbit2D } from "./kepler.ts";

/**
 * Capsule re-entry in the orbital plane: 2-body gravity + aerodynamic drag/lift + Sutton–Graves stagnation-point
 * heating (q = 1.7415e-4 sqrt(rho/Rn) v^3). Atmosphere co-rotation and winds are ignored. Numbers describe a generic
 * 4.5 t blunt capsule with an ablative shield, loosely Dragon/Orion class. Approximate: for illustration.
 */
export const CAPSULE = {
  mass: 4500, // kg
  diameter: 3.7, // m
  noseRadius: 4.7, // m effective radius for stagnation heating
  cd: 1.3,
  liftToDrag: 0.22, // trim L/D (with lift vector control)
  drogueCdA: 25, // m^2
  mainCdA: 700, // m^2
  /** Heat-shield capacity (approximate). */
  maxFlux: 2.0e6, // W/m^2 peak
  maxLoad: 2.2e8, // J/m^2 integrated
  maxG: 12, // survivable for a short pulse in a seat
};
const AREA = Math.PI * (CAPSULE.diameter / 2) ** 2;

export type ChuteState = "none" | "drogue" | "main" | "failed";
export type ReentryPhase = "orbit" | "entry" | "chute" | "splashdown" | "burnup" | "crash" | "skipped";

export type ReentryState = {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alt: number; // km
  speed: number; // m/s (inertial; used as air-relative)
  vSink: number; // m/s downward (radial)
  gamma: number; // flight-path angle, rad (negative = descending)
  g: number; // deceleration load in g
  q: number; // dynamic pressure, Pa
  heatFlux: number; // W/m^2
  heatLoad: number; // J/m^2
  shield: number; // 1 = intact .. 0 = gone
  mach: number;
  chute: ChuteState;
  chuteT: number;
  lift: -1 | 0 | 1;
  phase: ReentryPhase;
  maxG: number;
  maxFlux: number;
  maxAlt: number;
  /** Plasma blackout flag (communications) when heating is intense. */
  blackout: boolean;
  events: { t: number; label: string }[];
  message: string;
  downrange: number; // km along ground track since entry interface
  /** Result details at the end. */
  splashSpeed: number;
  ang0: number;
};

export function createReentryFromState(x: number, y: number, vx: number, vy: number): ReentryState {
  const r = Math.hypot(x, y);
  const s: ReentryState = {
    t: 0,
    x,
    y,
    vx,
    vy,
    alt: r - R_EARTH,
    speed: Math.hypot(vx, vy) * 1000,
    vSink: 0,
    gamma: 0,
    g: 0,
    q: 0,
    heatFlux: 0,
    heatLoad: 0,
    shield: 1,
    mach: 0,
    chute: "none",
    chuteT: 0,
    lift: 0,
    phase: r - R_EARTH > ATMO_TOP ? "orbit" : "entry",
    maxG: 0,
    maxFlux: 0,
    maxAlt: r - R_EARTH,
    blackout: false,
    events: [],
    message: "",
    downrange: 0,
    splashSpeed: 0,
    ang0: Math.atan2(y, x),
  };
  updateDerived(s);
  return s;
}

/** Start in a circular orbit and apply a retrograde deorbit burn (km/s). */
export function createReentryFromDeorbit(orbitAltKm: number, retroDvMs: number): ReentryState {
  const r = R_EARTH + orbitAltKm;
  const v = circularSpeed(r) - retroDvMs / 1000;
  const s = createReentryFromState(r, 0, 0, v);
  s.phase = "orbit";
  s.events.push({ t: 0, label: `Deorbit burn ${Math.round(retroDvMs)} m/s` });
  return s;
}

function updateDerived(s: ReentryState) {
  const r = Math.hypot(s.x, s.y);
  s.alt = r - R_EARTH;
  s.speed = Math.hypot(s.vx, s.vy) * 1000;
  const rx = s.x / r,
    ry = s.y / r;
  const vr = s.vx * rx + s.vy * ry;
  const vh = -s.vx * ry + s.vy * rx;
  s.gamma = Math.atan2(vr, vh);
  s.vSink = -vr * 1000;
  const rho = airDensity(s.alt);
  s.q = 0.5 * rho * s.speed * s.speed;
  s.heatFlux = 1.7415e-4 * Math.sqrt(rho / CAPSULE.noseRadius) * s.speed ** 3;
  s.mach = s.speed / speedOfSound(Math.max(0, s.alt));
}

function log(s: ReentryState, label: string) {
  s.events.push({ t: s.t, label });
}

/** Try to deploy the next parachute. Returns a short message. */
export function deployChute(s: ReentryState): string {
  if (s.phase !== "entry" && s.phase !== "chute") return "Not in the atmosphere yet.";
  if (s.chute === "none") {
    if (s.q > 20000 || s.speed > 300) {
      s.chute = "failed";
      s.message = "Drogue deployed too fast and shredded!";
      log(s, "Drogue chutes shredded (too fast)");
      return s.message;
    }
    if (s.alt > 15) return "Too high: wait until below ~12 km and under Mach 0.8.";
    s.chute = "drogue";
    s.chuteT = s.t;
    s.phase = "chute";
    log(s, "Drogue chutes");
    return "Drogue chutes deployed.";
  }
  if (s.chute === "drogue") {
    if (s.speed > 110 || s.alt > 5) {
      if (s.speed > 110) {
        s.chute = "failed";
        s.message = "Main chutes opened too fast and tore!";
        log(s, "Main chutes torn (too fast)");
        return s.message;
      }
      return "Wait: main chutes open below ~4 km.";
    }
    s.chute = "main";
    s.chuteT = s.t;
    log(s, "Main chutes");
    return "Main chutes deployed.";
  }
  return "";
}

/**
 * Advance the entry by dt seconds (<= 0.1 s in the atmosphere, up to a few seconds above it).
 * `assist` auto-deploys chutes at safe moments. Returns true while the flight continues.
 */
export function stepReentry(s: ReentryState, dt: number, assist = true): boolean {
  if (s.phase === "splashdown" || s.phase === "burnup" || s.phase === "crash" || s.phase === "skipped") return false;
  const r = Math.hypot(s.x, s.y);
  const rx = s.x / r,
    ry = s.y / r;
  const alt = r - R_EARTH;
  const rho = airDensity(alt);
  const v = Math.hypot(s.vx, s.vy);
  const vMs = v * 1000;
  let cdA = CAPSULE.cd * AREA;
  // Parachutes inflate over a few seconds (reefing) so the opening shock stays survivable.
  if (s.chute === "drogue") cdA += (CAPSULE.drogueCdA - cdA) * Math.min(1, (s.t - s.chuteT) / 2.5);
  else if (s.chute === "main") {
    const f = Math.min(1, (s.t - s.chuteT) / 9);
    cdA = CAPSULE.drogueCdA + (CAPSULE.mainCdA - CAPSULE.drogueCdA) * f * f;
  }
  const shieldFactor = 1;
  // drag (km/s^2) opposite to velocity
  const dragA = (0.5 * rho * vMs * vMs * cdA) / CAPSULE.mass / 1000 / shieldFactor;
  const ux = v > 1e-9 ? s.vx / v : 0,
    uy = v > 1e-9 ? s.vy / v : 0;
  let ax = -dragA * ux - (MU_EARTH / (r * r)) * rx;
  let ay = -dragA * uy - (MU_EARTH / (r * r)) * ry;
  if (s.chute === "none" && s.lift !== 0 && alt < ATMO_TOP) {
    // lift perpendicular to velocity; +1 = lift "up" (away from Earth)
    const px = -uy,
      py = ux; // left of velocity
    const up = px * rx + py * ry >= 0 ? 1 : -1; // which perpendicular points outward
    const liftA = dragA * CAPSULE.liftToDrag * s.lift * up;
    ax += px * liftA;
    ay += py * liftA;
  }
  // Under parachutes add a little buoyancy-free terminal behaviour automatically through drag.
  s.vx += ax * dt;
  s.vy += ay * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.t += dt;
  updateDerived(s);
  s.downrange = R_EARTH * Math.abs(wrapAngle(Math.atan2(s.y, s.x) - s.ang0));
  s.g = (dragA * 1000) / G0;
  if (alt < ATMO_TOP) {
    s.maxG = Math.max(s.maxG, s.g);
    s.maxFlux = Math.max(s.maxFlux, s.heatFlux);
    s.heatLoad += s.heatFlux * dt;
  }
  s.maxAlt = Math.max(s.maxAlt, s.alt);

  if (s.phase === "orbit" && s.alt <= ATMO_TOP) {
    s.phase = "entry";
    log(s, "Entry interface (120 km)");
    s.maxAlt = s.alt;
  }
  s.blackout = s.heatFlux > 3e5 && s.alt < 90 && s.alt > 40 && s.chute === "none";
  // shield health
  s.shield = Math.max(0, 1 - Math.max(s.heatLoad / CAPSULE.maxLoad, s.heatFlux / CAPSULE.maxFlux > 1 ? 1 : 0));

  if (s.phase === "entry" || s.phase === "chute") {
    if (s.heatFlux > CAPSULE.maxFlux * 1.05 || s.heatLoad > CAPSULE.maxLoad) {
      s.phase = "burnup";
      s.message = "Heat shield overwhelmed: the capsule burned up.";
      log(s, "Heat shield failure");
      return false;
    }
    if (s.g > CAPSULE.maxG * 2) {
      s.phase = "burnup";
      s.message = "Structural failure: deceleration far beyond limits.";
      log(s, "Structural failure");
      return false;
    }
    // skipped back out of the atmosphere
    if (s.alt > ATMO_TOP + 3 && s.t > 5 && s.vSink < 0 && s.chute === "none") {
      const o = orbit2D(s.x, s.y, s.vx, s.vy, MU_EARTH);
      s.phase = "skipped";
      s.message = o.bound
        ? `Bounced off the atmosphere: back in orbit (perigee ${Math.round(o.periapsis - R_EARTH)} km). Burn harder or steepen the entry.`
        : "Skipped out onto an escape trajectory.";
      log(s, "Skipped out of the atmosphere");
      return false;
    }
    // automatic chute assist
    if (assist) {
      if (s.chute === "none" && s.alt < 11 && s.q < 15000 && s.speed < 250) deployChute(s);
      else if (s.chute === "drogue" && s.alt < 3.8 && s.speed < 100) deployChute(s);
    }
    if (s.alt <= 0) {
      s.alt = 0;
      s.splashSpeed = s.speed;
      if (s.chute === "main" && s.speed < 25 && s.maxG <= CAPSULE.maxG) {
        s.phase = "splashdown";
        s.message = `Splashdown at ${s.speed.toFixed(0)} m/s! Peak ${s.maxG.toFixed(1)} g.`;
        log(s, "Splashdown");
      } else if (s.maxG > CAPSULE.maxG) {
        s.phase = "crash";
        s.message = `Impact survived only as wreckage: peak ${s.maxG.toFixed(1)} g was too much.`;
        log(s, "Overload");
      } else {
        s.phase = "crash";
        s.message =
          s.chute === "main"
            ? `Hard impact at ${s.speed.toFixed(0)} m/s.`
            : `Hit the water at ${s.speed.toFixed(0)} m/s without enough parachute.`;
        log(s, "Hard impact");
      }
      return false;
    }
  }
  if (s.phase === "orbit" && s.alt < 0) {
    s.phase = "crash";
    return false;
  }
  return true;
}

function wrapAngle(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Step size that is coarse in space and fine in air. */
export function reentryDt(s: ReentryState): number {
  if (s.alt > 200) return 4;
  if (s.alt > 130) return 1;
  if (s.chute === "main") return 0.2;
  return 0.05;
}

export function simulateReentry(orbitAlt: number, retroDv: number, lift: -1 | 0 | 1 = 0, assist = true, maxT = 4000): ReentryState {
  const s = createReentryFromDeorbit(orbitAlt, retroDv);
  s.lift = lift;
  let n = 0;
  while (s.t < maxT && n++ < 200000 && stepReentry(s, reentryDt(s), assist)) {
    /* coasting and descending */
  }
  return s;
}
