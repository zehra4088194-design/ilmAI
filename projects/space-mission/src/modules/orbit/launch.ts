import { G0, MU_EARTH, R_EARTH } from "./constants.ts";
import { orbit2D } from "./kepler.ts";
import { airDensity } from "./atmosphere.ts";

/**
 * 2D ascent simulation (vertical plane, inertial, Earth's rotation bonus ignored) of a generic two-stage
 * kerolox rocket in the Falcon 9 class. Numbers are approximate and rounded; this is NOT a model of a specific
 * vehicle's performance, only of the physics: thrust, mass depletion, drag, gravity losses and the gravity turn.
 */
export type StageSpec = {
  name: string;
  dryMass: number; // kg
  propMass: number; // kg
  thrustSL: number; // N
  thrustVac: number; // N
  ispSL: number; // s
  ispVac: number; // s
  diameter: number; // m
};

export const ROCKET = {
  name: "Apsis-9 (generic two-stage)",
  stages: [
    {
      name: "Stage 1",
      dryMass: 25600,
      propMass: 395700,
      thrustSL: 7607e3,
      thrustVac: 8227e3,
      ispSL: 282,
      ispVac: 311,
      diameter: 3.7,
    },
    {
      name: "Stage 2",
      dryMass: 4000,
      propMass: 92670,
      thrustSL: 0.88e6,
      thrustVac: 0.981e6,
      ispSL: 300,
      ispVac: 348,
      diameter: 3.7,
    },
  ] as StageSpec[],
  fairingMass: 1700,
  payloadMass: 9000, // kg
  /** Drag coefficient based on frontal area (Mach dependent factor applied below). */
  cd: 0.3,
} as const;

export type LaunchPhase =
  | "pad"
  | "liftoff"
  | "pitch-over"
  | "gravity-turn"
  | "max-q"
  | "meco"
  | "stage-sep"
  | "second-stage"
  | "fairing"
  | "seco"
  | "orbit"
  | "failed";

export type LaunchEvent = { t: number; label: string };

export type LaunchState = {
  t: number;
  /** Polar position about Earth's centre in the launch plane. */
  x: number; // km, launch site on +x axis at t=0
  y: number;
  vx: number; // km/s
  vy: number;
  stage: 0 | 1;
  /** Propellant remaining in the current stage, kg. */
  prop: number;
  /** Prop remaining in stage 2 while stage 1 burns (kept separate). */
  prop2: number;
  fairingOn: boolean;
  throttle: number;
  pitch: number; // rad above local horizontal (90° = vertical)
  heading: number; // inertial direction of the nose, rad
  phase: LaunchPhase;
  maxQ: number; // Pa
  maxQt: number;
  events: LaunchEvent[];
  alt: number; // km
  speed: number; // km/s inertial
  downrange: number; // km along the surface
  accelG: number;
  mass: number;
  /** Spent first stage (ballistic, drawn falling away). */
  spent: { x: number; y: number; vx: number; vy: number; ang: number; omega: number; alive: boolean } | null;
  /** Result once decided */
  perigee: number;
  apogee: number;
  success: boolean;
};

export type LaunchParams = {
  /** Pitch kick: how far the nose tips over (degrees) at the end of the vertical rise. 0.5..8 */
  kickDeg: number;
  /** Seconds of vertical flight before the kick. */
  kickAt: number;
  /** Target circular orbit altitude for second-stage cutoff (km). */
  targetAlt: number;
};

export const DEFAULT_LAUNCH: LaunchParams = { kickDeg: 3.0, kickAt: 8, targetAlt: 400 };

export function totalMass(s: LaunchState): number {
  const R = ROCKET;
  let m = R.payloadMass + (s.fairingOn ? R.fairingMass : 0);
  m += R.stages[1].dryMass + s.prop2;
  if (s.stage === 0) m += R.stages[0].dryMass + s.prop;
  return m;
}

export function createLaunch(): LaunchState {
  const R = ROCKET;
  const s: LaunchState = {
    t: 0,
    x: R_EARTH,
    y: 0,
    vx: 0,
    vy: 0,
    stage: 0,
    prop: R.stages[0].propMass,
    prop2: R.stages[1].propMass,
    fairingOn: true,
    throttle: 1,
    pitch: Math.PI / 2,
    heading: 0,
    phase: "pad",
    maxQ: 0,
    maxQt: 0,
    events: [],
    alt: 0,
    speed: 0,
    downrange: 0,
    accelG: 1,
    mass: 0,
    spent: null,
    perigee: 0,
    apogee: 0,
    success: false,
  };
  s.mass = totalMass(s);
  return s;
}

function logEvent(s: LaunchState, label: string) {
  s.events.push({ t: s.t, label });
}

/** Vehicle drag acceleration scale: Cd with a transonic bump. */
function dragCd(speedMs: number, altKm: number): number {
  const mach = speedMs / (altKm < 11 ? 340 - 4.1 * altKm : 295);
  const bump = 1 + 1.1 * Math.exp(-((mach - 1.1) ** 2) / 0.18);
  return ROCKET.cd * bump;
}

const AREA = Math.PI * (ROCKET.stages[0].diameter / 2) ** 2;

/** Pitch program: vertical rise, small kick, then follow the velocity vector (zero angle of attack). */
function pitchProgram(s: LaunchState, p: LaunchParams): number {
  const rr = Math.hypot(s.x, s.y);
  // local horizontal direction (east in our plane) is +theta
  const theta = Math.atan2(s.y, s.x);
  const rx = s.x / rr,
    ry = s.y / rr;
  const tx = -ry,
    ty = rx; // local horizontal (downrange)
  const vr = s.vx * rx + s.vy * ry;
  const vh = s.vx * tx + s.vy * ty;
  void theta;
  const alt = rr - R_EARTH;
  if (s.t < p.kickAt) return Math.PI / 2;
  const kickT = Math.min(1, (s.t - p.kickAt) / 6);
  const kick = (p.kickDeg * Math.PI) / 180 * kickT;
  if (s.t < p.kickAt + 6) return Math.PI / 2 - kick;
  const speed = Math.hypot(vr, vh);
  if (speed < 0.02 || alt < 0.2) return Math.PI / 2 - kick;
  // Follow prograde, blend toward a minimum-loss profile; in vacuum steer the final burn toward horizontal.
  const flightPath = Math.atan2(vr, vh); // above local horizontal
  if (s.stage === 1) {
    // Second stage: closed-loop "altitude hold" guidance. Aim for a vertical speed that brings the orbit to the
    // target altitude, then use the thrust's vertical component to cancel (gravity - centrifugal) and close the error.
    const rr2 = rr;
    const m = totalMass(s);
    const st2 = ROCKET.stages[1];
    const thrustN = Math.max(1, st2.thrustVac * s.throttle);
    const aT = thrustN / m / 1000; // km/s^2
    // Time-to-go from the rocket equation, then a triangular vertical-speed profile that ends at the target altitude with vr = 0.
    const vCirc = Math.sqrt(MU_EARTH / (R_EARTH + p.targetAlt));
    const ve = (st2.ispVac * G0) / 1000; // km/s
    const dvLeft = Math.max(0.05, vCirc - vh);
    const tGo = Math.max(8, ((m * ve) / (thrustN / 1000)) * (1 - Math.exp(-dvLeft / ve)));
    const vrTarget = Math.max(-0.1, Math.min(2.5, (2 * (p.targetAlt - alt)) / tGo));
    const gEff = MU_EARTH / (rr2 * rr2) - (vh * vh) / rr2; // km/s^2 still pulling down
    const need = (vrTarget - vr) / 10 + gEff;
    return Math.asin(Math.max(-0.7, Math.min(0.9, need / aT)));
  }
  return flightPath;
}

/**
 * Advance the ascent by dt seconds (use <= 0.1 s). Staging, fairing jettison and engine cut-off are automatic;
 * the player's parameter is the pitch kick. Returns true while the flight is still in progress.
 */
export function stepLaunch(s: LaunchState, p: LaunchParams, dt: number): boolean {
  if (s.phase === "orbit" || s.phase === "failed") return false;
  const R = ROCKET;
  const rr = Math.hypot(s.x, s.y);
  const alt = rr - R_EARTH;
  const rx = s.x / rr,
    ry = s.y / rr;
  const tx = -ry,
    ty = rx;

  if (s.phase === "pad") {
    s.phase = "liftoff";
    logEvent(s, "Liftoff");
  }

  // ---- attitude ----
  s.pitch = pitchProgram(s, p);
  // nose direction in inertial frame
  const nx = rx * Math.sin(s.pitch) + tx * Math.cos(s.pitch);
  const ny = ry * Math.sin(s.pitch) + ty * Math.cos(s.pitch);
  s.heading = Math.atan2(ny, nx);

  // ---- engine ----
  const st = R.stages[s.stage];
  const rho = airDensity(alt);
  if (s.stage === 0) {
    // throttle down through max dynamic pressure, like real boosters do
    const qNow = 0.5 * rho * (s.speed * 1000) ** 2;
    s.throttle = qNow > 30000 && s.alt < 25 ? 0.75 : 1;
  }
  const pFrac = Math.min(1, rho / 1.225); // proxy for ambient pressure fraction
  const thrust = (st.thrustVac + (st.thrustSL - st.thrustVac) * pFrac) * s.throttle;
  const isp = st.ispVac + (st.ispSL - st.ispVac) * pFrac;
  const mdot = thrust / (isp * G0);
  const propLeft = s.stage === 0 ? s.prop : s.prop2;
  const burn = Math.min(propLeft, mdot * dt);
  const thrustEff = mdot > 0 ? thrust * (burn / (mdot * dt)) : 0;

  // Throttle down on stage 1 near max-q region and to cap acceleration at ~4 g (stage 2)
  const m = totalMass(s);
  const aThrust = thrustEff / m; // m/s^2

  // ---- drag ----
  const speedMs = Math.hypot(s.vx, s.vy) * 1000;
  const q = 0.5 * rho * speedMs * speedMs;
  if (q > s.maxQ) {
    s.maxQ = q;
    s.maxQt = s.t;
  }
  const drag = (q * dragCd(speedMs, alt) * AREA) / m; // m/s^2
  const sp = Math.max(1e-9, Math.hypot(s.vx, s.vy));
  const dax = -(drag * s.vx) / sp,
    day = -(drag * s.vy) / sp;

  // ---- gravity ----
  const g = MU_EARTH / (rr * rr); // km/s^2
  const ax = (aThrust * Math.cos(s.heading) + dax) / 1000 - g * rx;
  const ay = (aThrust * Math.sin(s.heading) + day) / 1000 - g * ry;
  s.accelG = Math.hypot(aThrust * Math.cos(s.heading) + dax, aThrust * Math.sin(s.heading) + day) / G0 + (alt < 1 ? 1 : 0);

  // On the pad the engines must overcome weight: hold until thrust > weight (it is, TWR ~1.4)
  s.vx += ax * dt;
  s.vy += ay * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.t += dt;
  if (s.stage === 0) s.prop -= burn;
  else s.prop2 -= burn;
  s.mass = totalMass(s);
  const r2 = Math.hypot(s.x, s.y);
  s.alt = r2 - R_EARTH;
  s.speed = Math.hypot(s.vx, s.vy);
  s.downrange = R_EARTH * Math.atan2(s.y, s.x);

  // ---- ground ----
  if (s.alt < 0 && s.t > 2) {
    s.alt = 0;
    s.phase = "failed";
    logEvent(s, "Vehicle lost: impact");
    return false;
  }
  if (s.alt < 0) {
    // sitting on the pad until thrust exceeds weight
    s.x = R_EARTH;
    s.y = 0;
    s.vx = Math.max(0, s.vx);
    s.vy = Math.max(0, s.vy);
    s.alt = 0;
  }

  // ---- events ----
  if (s.phase === "liftoff" && s.t >= p.kickAt) {
    s.phase = "pitch-over";
    logEvent(s, "Pitch kick");
  } else if (s.phase === "pitch-over" && s.t >= p.kickAt + 6) {
    s.phase = "gravity-turn";
    logEvent(s, "Gravity turn: follow the velocity vector");
  }
  if (s.stage === 0 && s.t > s.maxQt + 3 && s.maxQt > 0 && !s.events.some((e) => e.label === "Max-Q")) {
    logEvent(s, "Max-Q");
    s.events[s.events.length - 1].t = s.maxQt;
  }
  if (s.stage === 0 && s.prop <= 1) {
    logEvent(s, "MECO: main engine cutoff");
    s.phase = "meco";
    // stage separation
    s.spent = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, ang: s.heading, omega: 0.15, alive: true };
    s.stage = 1;
    logEvent(s, "Stage separation");
    s.phase = "stage-sep";
  } else if (s.stage === 1 && s.phase === "stage-sep" && s.t > (s.events[s.events.length - 1]?.t ?? 0) + 4) {
    logEvent(s, "Second-stage ignition");
    s.phase = "second-stage";
  }
  if (s.fairingOn && s.stage === 1 && s.alt > 110) {
    s.fairingOn = false;
    logEvent(s, "Fairing jettison");
  }

  // ---- second stage cutoff: when the orbit reaches the target perigee or fuel is out ----
  if (s.stage === 1) {
    const o = orbit2D(s.x, s.y, s.vx, s.vy, MU_EARTH);
    const periAlt = o.periapsis - R_EARTH;
    s.perigee = periAlt;
    s.apogee = o.apoapsis - R_EARTH;
    // Cut off when the orbital energy matches the circular orbit at the target altitude.
    const seco = o.bound && o.a >= R_EARTH + p.targetAlt && periAlt > 100;
    if (seco || s.prop2 <= 1) {
      s.throttle = 0;
      logEvent(s, "SECO: second-stage cutoff");
      s.success = o.bound && periAlt > 120;
      s.phase = s.success ? "orbit" : "failed";
      if (s.success) logEvent(s, `Orbit: ${Math.round(periAlt)} × ${Math.round(s.apogee)} km`);
      else logEvent(s, `Insufficient orbit: ${Math.round(periAlt)} × ${Math.round(Math.min(s.apogee, 99999))} km`);
      return false;
    }
  }

  // Spent first stage: simple ballistic fall with drag
  if (s.spent && s.spent.alive) {
    const sp2 = s.spent;
    const rr2 = Math.hypot(sp2.x, sp2.y);
    const g2 = MU_EARTH / (rr2 * rr2);
    const h2 = rr2 - R_EARTH;
    const v2 = Math.hypot(sp2.vx, sp2.vy);
    const dr = (0.5 * airDensity(h2) * v2 * v2 * 1000 * 1000 * 0.9 * AREA) / (R.stages[0].dryMass + 2000) / 1000; // km/s^2
    sp2.vx += (-(sp2.x / rr2) * g2 - (sp2.vx / Math.max(v2, 1e-9)) * dr) * dt;
    sp2.vy += (-(sp2.y / rr2) * g2 - (sp2.vy / Math.max(v2, 1e-9)) * dr) * dt;
    sp2.x += sp2.vx * dt;
    sp2.y += sp2.vy * dt;
    sp2.ang += sp2.omega * dt;
    if (Math.hypot(sp2.x, sp2.y) < R_EARTH) sp2.alive = false;
  }
  return true;
}

/** Run a whole ascent headlessly (for tests and for previewing the outcome of a parameter choice). */
export function simulateAscent(p: LaunchParams, dt = 0.1, maxT = 1500): LaunchState {
  const s = createLaunch();
  while (s.t < maxT && stepLaunch(s, p, dt)) {
    /* keep stepping */
  }
  return s;
}
