// Return-phase simulators: (1) reusable booster flip/boost-back/entry burn/grid fins/landing burn,
// (2) capsule re-entry and launch-escape (polar, drag + lift, Sutton-Graves heating, parachutes),
// (3) Shuttle-style glide (scripted reference profile with physics-derived readouts).
import * as P from "./physics.ts";
import type { Recovery, VehicleSpec } from "./vehicles.ts";

/* =========================================== booster =========================================== */

export type BoosterPhase = "flip" | "boostback" | "coast" | "entry-burn" | "descent" | "landing-burn" | "landed" | "crashed";
export type BoosterEvent = { id: string; t: number; info?: string };
export type BoosterState = {
  rec: Recovery;
  mode: "pad" | "ship" | "catch";
  t: number; phase: BoosterPhase;
  x: number; y: number; vx: number; vy: number; // x downrange (m), y altitude (m)
  dry: number; prop: number; m: number;
  ang: number; // thrust-axis direction, deg from +x (downrange), 90 = nose up
  xT: number; // target x
  thrust: number; q: number; mach: number; accel: number; finsOut: boolean;
  fuelUsed: { boostback: number; entry: number; landing: number };
  events: BoosterEvent[]; done: Set<string>;
  result: { ok: boolean; reason: string; vTouch: number; miss: number; hVx: number } | null;
  predT: number; predErr: number; entryAlt: number; entryEndSpeed: number; lateral: boolean; tPhase: number; ignAlt: number;
};

const AIR = { rho: 0, p: 0, T: 0, a: 0 };

export function createBooster(spec: VehicleSpec, state: { alt: number; vr: number; vh: number; psiDeg: number }, mode: "pad" | "ship" | "catch", propKg: number, dryKg: number): BoosterState {
  const rec = spec.recovery!;
  const b: BoosterState = {
    rec, mode, t: 0, phase: "flip",
    x: 0, y: state.alt, vx: state.vh, vy: state.vr,
    dry: dryKg, prop: propKg, m: dryKg + propKg,
    ang: state.psiDeg, xT: 0,
    thrust: 0, q: 0, mach: 0, accel: 0, finsOut: false,
    fuelUsed: { boostback: 0, entry: 0, landing: 0 },
    events: [], done: new Set(), result: null,
    entryAlt: rec.mode === "catch" ? 52000 : 64000, entryEndSpeed: rec.mode === "catch" ? 850 : mode === "ship" ? 950 : 850, lateral: true, tPhase: 0, ignAlt: 0, predT: -10, predErr: 0,
  };
  if (mode === "ship") {
    // droneship: no boost-back; station the ship at the nominal (uncontrolled) landing point
    b.phase = "flip";
    const pred = predictLanding(b, "coast");
    b.xT = pred;
  } else {
    b.xT = 0;
  }
  return b;
}

function bemit(b: BoosterState, id: string, info?: string) {
  if (b.done.has(id)) return;
  b.done.add(id);
  b.events.push({ id, t: b.t, info });
}

function thrustFor(b: BoosterState, nEng: number, throttle: number, alt: number) {
  const rec = b.rec;
  AIR.p = 0;
  P.atmosphere(Math.max(0, alt), AIR);
  const isp = P.ispAtPressure(rec.ispVac, rec.ispSL, AIR.p);
  const tVacFrac = (rec.thrustVacEach * nEng * throttle) / rec.ispVac; // N per s of Isp -> mass flow * g0
  const mdot = tVacFrac / P.G0;
  return { thrust: mdot * isp * P.G0, mdot };
}

/** Predict touchdown x if the controller runs from `from` phase without lateral steering. */
export function predictLanding(b0: BoosterState, from: BoosterPhase = "coast", dt = 0.1): number {
  const b: BoosterState = { ...b0, events: [], done: new Set(), fuelUsed: { ...b0.fuelUsed }, result: null, phase: from, lateral: false };
  let guard = 0;
  while (!b.result && guard++ < 20000) stepBooster(b, dt);
  return b.x;
}

export function stepBooster(b: BoosterState, dtReq: number) {
  if (b.result) return;
  const dt = dtReq;
  const rec = b.rec;
  b.t += dt;
  b.tPhase += dt;
  P.atmosphere(Math.max(0, b.y), AIR);
  const vAir = Math.hypot(b.vx, b.vy);
  b.q = P.dynamicPressure(AIR.rho, vAir);
  b.mach = AIR.a > 0 ? vAir / AIR.a : 0;
  const g = P.gravityAt(b.y);
  b.m = b.dry + b.prop;
  let T = 0;
  let angCmd = b.ang;
  let nEng = 0;
  let thr = 0;

  const setPhase = (p: BoosterPhase) => { b.phase = p; b.tPhase = 0; };

  // attitude target (thrust axis points where the engines push the vehicle)
  const velAng = Math.atan2(b.vy, b.vx) / P.DEG; // direction of velocity
  switch (b.phase) {
    case "flip": {
      bemit(b, "booster-flip");
      angCmd = b.mode === "ship" ? velAng + 180 : 172; // ship: engines forward (retrograde); pad: point back toward the pad
      const rate = 18; // deg/s cold-gas rotation
      let d = angCmd - b.ang;
      d = ((d + 540) % 360) - 180;
      b.ang += Math.max(-rate * dt, Math.min(rate * dt, d));
      if (Math.abs(d) < 3 || b.tPhase > 25) setPhase(b.mode === "ship" ? "coast" : "boostback");
      break;
    }
    case "boostback": {
      bemit(b, "boostback", "burn to cancel downrange speed");
      b.ang = 172;
      let pred = predictLanding(b, "coast", 0.5);
      if (pred < b.xT + 9000) pred = predictLanding(b, "coast", 0.1);
      nEng = Math.min(3, rec.nEngines);
      if (rec.mode === "catch") nEng = 13;
      thr = Math.max(0.1, Math.min(1, (pred - b.xT) / 5000));
      const r = thrustFor(b, nEng, thr, b.y);
      T = r.thrust;
      const used = Math.min(b.prop, r.mdot * dt);
      b.prop -= used;
      b.fuelUsed.boostback += used;
      if (pred <= b.xT + 150 || b.vx < -500 || b.prop < 5000 || b.tPhase > 120) {
        bemit(b, "boostback-end", `${(b.fuelUsed.boostback / 1000).toFixed(1)} t used`);
        setPhase("coast");
        T = 0;
      }
      break;
    }
    default:
      break;
  }

  if (b.phase === "coast" || b.phase === "entry-burn" || b.phase === "descent") {
    // engines-first, aligned with velocity so that drag acts on the base (grid fins bite)
    const target = velAng + 180;
    let d = target - b.ang;
    d = ((d + 540) % 360) - 180;
    b.ang += Math.max(-25 * dt, Math.min(25 * dt, d));
    if (!b.finsOut && b.y < 95000 && b.vy < 0 && (b.mode !== "ship" || true)) {
      b.finsOut = true;
      bemit(b, "grid-fins", "deployed");
    }
    if (b.phase === "coast" && b.vy < 0 && b.y < b.entryAlt) {
      setPhase("entry-burn");
      bemit(b, "entry-burn", `at ${(b.y / 1000).toFixed(0)} km`);
    }
    if (b.phase === "entry-burn") {
      nEng = 3;
      thr = 0.5;
      const r = thrustFor(b, nEng, thr, b.y);
      T = r.thrust;
      const used = Math.min(b.prop, r.mdot * dt);
      b.prop -= used;
      b.fuelUsed.entry += used;
      if (vAir < b.entryEndSpeed || b.prop < 1000 || b.tPhase > 40) {
        bemit(b, "entry-burn-end", `${(b.fuelUsed.entry / 1000).toFixed(1)} t used`);
        setPhase("descent");
        T = 0;
      }
    }
    if (b.phase === "descent") {
      // hoverslam: ignite when the altitude equals the stopping distance at full single-engine thrust (with drag helping)
      if (b.vy < 0 && b.y < 40000) {
        // would we still be able to stop above ground if we coasted one more half-second?
        const vv = Math.max(1, Math.hypot(b.vx, b.vy));
        const aD = (b.q * 2.4 * (Math.PI * rec.diameter * rec.diameter) / 4) / b.m;
        const y2 = b.y + b.vy * 0.5;
        const vy2 = b.vy + 0.5 * (-g + (aD * -b.vy) / vv);
        const s = stopDistance(b, y2, vy2);
        if (y2 - s * 1.35 < 40) {
          setPhase("landing-burn");
          b.ignAlt = b.y;
          bemit(b, "landing-burn", `at ${(b.y / 1000).toFixed(1)} km`);
        }
      }
    }
  }

  if (b.phase === "landing-burn") {
    const land = landingEngines(b);
    const full = thrustFor(b, land.n, 1, b.y).thrust;
    const tMin = full * rec.minThrottle;
    const h = Math.max(b.y, 0);
    const vDown = -b.vy;
    const vv = Math.max(1, Math.hypot(b.vx, b.vy));
    const aDragUp = ((b.q * 2.4 * (Math.PI * rec.diameter * rec.diameter)) / 4 / b.m) * (vDown / vv);
    const vTd = 3.0;
    const aReq = vDown > vTd ? (vDown * vDown - vTd * vTd) / (2 * Math.max(h, 0.5)) : 0;
    const aCmd = vDown > vTd ? Math.max(-g, aReq * 1.03 - aDragUp) : -0.25 * g;
    // lateral: null horizontal speed and steer toward target
    const toT = b.xT - b.x;
    const tgo = Math.max(6, h / Math.max(40, vDown * 0.6));
    const vxDes = b.lateral ? Math.max(-45, Math.min(45, 0.12 * toT)) : 0;
    void tgo;
    const axCmd = 0.8 * (vxDes - b.vx);
    const maxTilt = 16 * P.DEG;
    let tilt = Math.atan2(axCmd, Math.max(1, g + aCmd));
    tilt = Math.max(-maxTilt, Math.min(maxTilt, tilt));
    const wantT = Math.max(tMin, Math.min(full, (b.m * (g + aCmd)) / Math.cos(tilt)));
    nEng = land.n;
    b.ang = 90 - tilt / P.DEG;
    const r2 = thrustFor(b, nEng, wantT / full, b.y);
    T = r2.thrust;
    const used = Math.min(b.prop, r2.mdot * dt);
    b.prop -= used;
    b.fuelUsed.landing += used;
    if (b.prop <= 0) T = 0;
  }

  // forces
  const angR = b.ang * P.DEG;
  const Tx = T * Math.cos(angR);
  const Ty = T * Math.sin(angR);
  const cdA = b.finsOut ? 2.4 * (Math.PI * rec.diameter * rec.diameter) / 4 : 0.9 * (Math.PI * rec.diameter * rec.diameter) / 4;
  const drag = b.q * cdA;
  const Dx = vAir > 1 ? (-drag * b.vx) / vAir : 0;
  const Dy = vAir > 1 ? (-drag * b.vy) / vAir : 0;
  // grid-fin lateral lift: steer toward the target while descending in atmosphere
  let Lx = 0;
  if (b.lateral && b.finsOut && (b.phase === "descent" || b.phase === "entry-burn" || b.phase === "coast") && b.y > 1500) {
    if (b.t - b.predT >= 1) {
      b.predT = b.t;
      b.predErr = b.xT - predictLanding(b, b.phase);
    }
    const aMax = (b.q * rec.finArea * 2.5) / b.m;
    Lx = b.m * Math.max(-aMax, Math.min(aMax, 3e-4 * b.predErr));
  }
  const ax = (Tx + Dx + Lx) / b.m;
  const ay = (Ty + Dy) / b.m - g;
  b.accel = Math.hypot(ax, ay + g) / P.G0;
  b.thrust = T;
  b.vx += ax * dt;
  b.vy += ay * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  if (b.phase === "landing-burn" || b.phase === "descent" || b.phase === "coast" || b.phase === "entry-burn") {
    if (b.y <= 0 && b.vy < 0) {
      b.y = 0;
      const vT = Math.hypot(b.vx, b.vy);
      const miss = Math.abs(b.x - b.xT);
      const hv = Math.abs(b.vx);
      const tiltOk = true;
      const tol = b.mode === "ship" ? 150 : 100;
      let ok = vT <= 8 && hv <= 4 && miss <= tol && tiltOk && b.phase === "landing-burn";
      let reason = ok
        ? `Touchdown at ${vT.toFixed(1)} m/s, ${miss.toFixed(0)} m from the ${b.mode === "ship" ? "ship's centre" : b.mode === "catch" ? "catch point" : "pad centre"}.`
        : b.phase !== "landing-burn"
          ? "The booster hit the surface without a landing burn."
          : miss > tol
            ? `Missed the landing target by ${miss.toFixed(0)} m.`
            : `Touched down too fast (${vT.toFixed(1)} m/s vertical/total).`;
      if (b.prop <= 0 && !ok) reason += " Out of propellant.";
      b.result = { ok, reason, vTouch: vT, miss, hVx: hv };
      b.phase = ok ? "landed" : "crashed";
      bemit(b, ok ? "landing" : "crash", reason);
    }
  }
}

function stopDistance(b: BoosterState, y0 = b.y, vy0 = b.vy) {
  const land = landingEngines(b);
  const area = (Math.PI * b.rec.diameter * b.rec.diameter) / 4;
  let y = y0, vy = vy0, m = b.m;
  const mdot = (b.rec.thrustVacEach * land.n) / (b.rec.ispVac * P.G0);
  for (let i = 0; i < 500 && vy < 0; i++) {
    P.atmosphere(Math.max(0, y), AIR);
    const th = (b.rec.thrustSLEach * land.n * 1) * (b.rec.ispVac / b.rec.ispSL > 1 ? 1 : 1);
    const q = 0.5 * AIR.rho * vy * vy;
    const a = (th + q * 2.4 * area) / m - P.gravityAt(y);
    vy += a * 0.25;
    y += vy * 0.25;
    m -= mdot * 0.25 * 0.9;
  }
  return y0 - Math.max(0, y);
}

function landingEngines(b: BoosterState) {
  const rec = b.rec;
  const n = rec.mode === "catch" ? 3 : 1;
  const tMax = n * rec.thrustSLEach;
  const tMin = n * rec.thrustSLEach * rec.minThrottle;
  return { n, tMax, tMin };
}

/* ============================================ capsule ============================================ */

export type CapsuleSpec = {
  id: string; name: string; operator: string;
  mass: number; // kg at entry
  diameter: number; // heat-shield diameter, m
  cd: number; // hypersonic drag coefficient
  ld: number; // hypersonic lift-to-drag (nominal lifting entry)
  noseRadius: number; // effective stagnation radius, m
  drogue: { alt: number; cdA: number; name: string };
  main: { alt: number; cdA: number; name: string };
  landing: "ocean" | "land";
  softLanding?: boolean;
  shield: string;
  les: { thrust: number; burn: number; name: string; stackMass?: number }; // stackMass: whole escaping stack incl. tower/orbital module, kg (approx.)
  note: string;
};

export const CAPSULES: CapsuleSpec[] = [
  { id: "launch:cap-vostok", name: "Vostok 3KA descent sphere", operator: "USSR", mass: 2460, diameter: 2.3, cd: 0.9, ld: 0, noseRadius: 1.15, drogue: { alt: 8000, cdA: 25, name: "drogue" }, main: { alt: 4000, cdA: 620, name: "main" }, landing: "land", softLanding: false, shield: "Ablative (asbestos-fabric / resin) covering most of the sphere", les: { thrust: 0, burn: 0, name: "none (ejection seat on early flights)" }, note: "Purely ballistic sphere, about 8 g peak. The cosmonaut ejected at about 7 km and landed on a separate parachute." },
  { id: "launch:cap-soyuz", name: "Soyuz descent module", operator: "Russia", mass: 3000, diameter: 2.17, cd: 1.3, ld: 0.25, noseRadius: 2.2, drogue: { alt: 9600, cdA: 20, name: "drogue" }, main: { alt: 7500, cdA: 900, name: "main" }, landing: "land", softLanding: true, shield: "Ablative heat shield on the base", les: { thrust: 1.0e6, burn: 4, name: "SAS escape motor (approx.)", stackMass: 6500 }, note: "Lifting entry about 4 g; ballistic backup mode about 8-9 g. Soft-landing engines fire about 1 m above the steppe." },
  { id: "launch:cap-apollo", name: "Apollo Command Module", operator: "NASA", mass: 5500, diameter: 3.9, cd: 1.3, ld: 0.3, noseRadius: 4.7, drogue: { alt: 7300, cdA: 230, name: "2 drogues" }, main: { alt: 3000, cdA: 1250, name: "3 mains" }, landing: "ocean", shield: "AVCOAT ablator on a honeycomb (the real return from the Moon was far faster, about 11 km/s)", les: { thrust: 6.67e5, burn: 3.2, name: "Launch Escape Motor (approx.)", stackMass: 9500 }, note: "Shown here returning from LEO. A lunar return is about 11 km/s and 6-7 g; heating is far higher." },
  { id: "launch:cap-orion", name: "Orion crew module", operator: "NASA / ESA", mass: 9300, diameter: 5.0, cd: 1.3, ld: 0.35, noseRadius: 6.0, drogue: { alt: 7000, cdA: 600, name: "2 drogues" }, main: { alt: 2800, cdA: 2200, name: "3 mains" }, landing: "ocean", shield: "AVCOAT ablator (block redesign after Artemis I char loss)", les: { thrust: 1.78e6, burn: 5, name: "Launch Abort System (approx.)", stackMass: 15000 }, note: "Shown from LEO. Artemis returns are lunar-return (about 11 km/s) skip entries." },
  { id: "launch:cap-shenzhou", name: "Shenzhou return module", operator: "China", mass: 3240, diameter: 2.5, cd: 1.3, ld: 0.25, noseRadius: 2.5, drogue: { alt: 10000, cdA: 25, name: "drogue" }, main: { alt: 8000, cdA: 1200, name: "main" }, landing: "land", softLanding: true, shield: "Ablative heat shield", les: { thrust: 1.0e6, burn: 4, name: "Escape tower motor (approx.)", stackMass: 7500 }, note: "Lands in Inner Mongolia with retro-rockets for a soft touchdown." },
  { id: "launch:cap-dragon", name: "Crew Dragon", operator: "SpaceX", mass: 9500, diameter: 4.0, cd: 1.3, ld: 0.2, noseRadius: 4.6, drogue: { alt: 5500, cdA: 40, name: "2 drogues" }, main: { alt: 1900, cdA: 3400, name: "4 mains" }, landing: "ocean", shield: "PICA-X ablative heat shield", les: { thrust: 5.9e5, burn: 6, name: "8x SuperDraco (approx.)", stackMass: 12000 }, note: "Splashdown off Florida or California; the trunk is jettisoned before entry." },
];
export const capsuleById: Record<string, CapsuleSpec> = Object.fromEntries(CAPSULES.map((c) => [c.id, c]));

export type CapsulePhase = "orbit" | "deorbit" | "coast" | "entry" | "drogue" | "main" | "landed" | "crashed" | "escape-burn" | "escape-coast";
export type CapsuleEvent = { id: string; t: number; info?: string };
export type Capsule = {
  spec: CapsuleSpec; t: number; phase: CapsulePhase;
  r: number; th: number; vr: number; vt: number;
  ballistic: boolean;
  alt: number; speed: number; q: number; mach: number; gLoad: number; heatFlux: number; heatLoad: number; peakG: number; peakFlux: number;
  blackout: boolean; chute: number; // current chute CdA
  drogueT: number; mainT: number; drogueOn: boolean; mainOn: boolean;
  tOffset: number; escape: boolean; lesT: number; lesDir: number; lesM: number;
  events: CapsuleEvent[]; done: Set<string>;
  result: { ok: boolean; reason: string; vTouch: number } | null;
  entryT: number; orbitAltKm: number;
};

function cemit(c: Capsule, id: string, info?: string) {
  if (c.done.has(id)) return;
  c.done.add(id);
  c.events.push({ id, t: c.t, info });
}

/** Retro delta-v (m/s) to drop a circular orbit at altKm to a perigee at periKm. */
export function deorbitDv(altKm: number, periKm: number) {
  const r1 = P.R_EARTH + altKm * 1000;
  const r2 = P.R_EARTH + periKm * 1000;
  const a = (r1 + r2) / 2;
  return P.circularVelocity(r1) - P.visViva(r1, a);
}

export function createCapsuleFromOrbit(spec: CapsuleSpec, altKm = 400, perigeeKm = 30, ballistic = false): Capsule {
  const r = P.R_EARTH + altKm * 1000;
  const c = blank(spec, r, 0, 0, P.circularVelocity(r));
  c.ballistic = ballistic;
  c.phase = "orbit";
  c.orbitAltKm = altKm;
  c.lesM = perigeeKm; // reuse field: target perigee
  return c;
}
function blank(spec: CapsuleSpec, r: number, th: number, vr: number, vt: number): Capsule {
  return {
    spec, t: 0, phase: "orbit", r, th, vr, vt, ballistic: false,
    alt: r - P.R_EARTH, speed: Math.hypot(vr, vt), q: 0, mach: 0, gLoad: 0, heatFlux: 0, heatLoad: 0, peakG: 0, peakFlux: 0,
    blackout: false, chute: 0, drogueT: -1, mainT: -1, drogueOn: false, mainOn: false,
    tOffset: 0, escape: false, lesT: 0, lesDir: 85, lesM: 0, events: [], done: new Set(), result: null, entryT: -1, orbitAltKm: 0,
  };
}
/** Perform the de-orbit burn (impulsive here; real ones last minutes) and start falling. */
export function deorbit(c: Capsule) {
  if (c.phase !== "orbit") return;
  const dv = deorbitDv(c.orbitAltKm, c.lesM || 30);
  c.vt -= dv;
  c.phase = "coast";
  cemit(c, "capsule-deorbit", `retro burn ${dv.toFixed(0)} m/s`);
}
/** Escape from a launch-vehicle state: LES burns away from the rocket, then the capsule falls and uses parachutes. */
export function createEscape(spec: CapsuleSpec, st: { r: number; th: number; vr: number; vt: number; fpaDeg: number }): Capsule {
  const c = blank(spec, st.r, st.th, st.vr, st.vt);
  c.escape = true;
  c.phase = "escape-burn";
  c.lesT = 0;
  c.lesDir = Math.min(88, st.fpaDeg + 15);
  c.lesM = spec.les.stackMass ?? spec.mass * 1.15;
  cemit(c, "les-fire", spec.les.name);
  return c;
}

const CAIR = { rho: 0, p: 0, T: 0, a: 0 };

export function stepCapsule(c: Capsule, dtReq: number) {
  if (c.result || c.phase === "orbit") return;
  const spec = c.spec;
  c.alt = c.r - P.R_EARTH;
  const fast = c.phase === "coast" && c.alt > 135000;
  const dt = fast ? Math.min(dtReq, 2) : Math.min(dtReq, 0.1);
  c.t += dt;
  P.atmosphere(Math.max(0, c.alt), CAIR);
  const v = Math.hypot(c.vr, c.vt);
  c.speed = v;
  c.q = P.dynamicPressure(CAIR.rho, v);
  c.mach = CAIR.a > 0 ? v / CAIR.a : 0;
  const area = (Math.PI * spec.diameter * spec.diameter) / 4;
  const m = c.escape ? c.lesM : spec.mass;

  if (c.phase === "coast" && c.alt < 121000) { c.phase = "entry"; c.entryT = c.t; cemit(c, "capsule-entry", `entry interface at ${(v / 1000).toFixed(2)} km/s`); }

  let Ar = 0, At = 0;
  let aero = 0;
  // thrust (LES)
  if (c.phase === "escape-burn") {
    const T = spec.les.thrust;
    c.lesT += dt;
    const ang = c.lesDir * P.DEG;
    Ar += (T * Math.sin(ang)) / m;
    At += (T * Math.cos(ang)) / m;
    if (c.lesT >= spec.les.burn) { c.phase = "escape-coast"; cemit(c, "les-burnout", `v ${v.toFixed(0)} m/s`); }
  }
  // aerodynamics
  const cdA = spec.cd * area + c.chute;
  const drag = c.q * cdA;
  if (v > 0.5) {
    Ar += (-drag * c.vr) / v / m;
    At += (-drag * c.vt) / v / m;
    aero += drag / m;
    if (!c.ballistic && spec.ld > 0 && c.phase === "entry" && !c.drogueOn) {
      const L = c.q * spec.cd * area * spec.ld * 0.7; // 0.7: partial lift-up (roll modulated)
      Ar += (L * c.vt) / v / m;
      At += (-L * c.vr) / v / m;
      aero += L / m;
    }
  }
  const g = P.gravityAt(c.alt);
  c.gLoad = c.phase === "escape-burn" ? Math.abs(spec.les.thrust / m - aero) / P.G0 : aero / P.G0; // thrust and drag oppose during the burn
  if ((c.phase === "entry" || c.escape) && c.gLoad > c.peakG) c.peakG = c.gLoad;
  c.heatFlux = P.stagnationHeatFlux(CAIR.rho, spec.noseRadius, v);
  if (c.heatFlux > c.peakFlux) c.peakFlux = c.heatFlux;
  c.heatLoad += c.heatFlux * dt;
  const bo = v > 3000 && c.alt < 92000 && c.alt > 35000 && c.heatFlux > 1.5e5;
  if (bo && !c.blackout) cemit(c, "blackout", "plasma sheath: radio signal lost (approximate)");
  if (!bo && c.blackout && !c.done.has("blackout-end")) cemit(c, "blackout-end", "signal reacquired");
  c.blackout = bo;

  // parachutes
  if (!c.drogueOn && c.vr < 0 && c.alt <= spec.drogue.alt && v < 450 && c.phase !== "escape-burn") {
    c.drogueOn = true; c.drogueT = c.t; c.phase = "drogue";
    cemit(c, "drogue", `${spec.drogue.name} at ${(c.alt / 1000).toFixed(1)} km`);
  }
  if (c.drogueOn && !c.mainOn && c.vr < 0 && c.alt <= spec.main.alt && c.t - c.drogueT > 2.5) {
    c.mainOn = true; c.mainT = c.t; c.phase = "main";
    cemit(c, "main-chutes", `${spec.main.name} at ${(c.alt / 1000).toFixed(1)} km`);
  }
  let target = 0;
  if (c.mainOn) target = spec.main.cdA * Math.min(1, 0.25 + (c.t - c.mainT) / 6);
  else if (c.drogueOn) target = spec.drogue.cdA * Math.min(1, (c.t - c.drogueT) / 3);
  c.chute += (target - c.chute) * Math.min(1, dt * 2);

  // integrate (RK2 midpoint on polar)
  const mu = P.MU_EARTH;
  const dvr1 = (c.vt * c.vt) / c.r - mu / (c.r * c.r) + Ar;
  const dvt1 = (-c.vr * c.vt) / c.r + At;
  const vrm = c.vr + 0.5 * dt * dvr1, vtm = c.vt + 0.5 * dt * dvt1, rm = c.r + 0.5 * dt * c.vr;
  const dvr2 = (vtm * vtm) / rm - mu / (rm * rm) + Ar;
  const dvt2 = (-vrm * vtm) / rm + At;
  c.th += (vtm / rm) * dt;
  c.r += vrm * dt;
  c.vr += dvr2 * dt;
  c.vt += dvt2 * dt;
  void g;
  c.alt = c.r - P.R_EARTH;

  if (c.alt <= 1.2 && c.vr < 0 && c.phase !== "escape-burn") {
    let vT = Math.hypot(c.vr, Math.max(0, c.vt - P.rotationSpeed(0)) * 0);
    vT = Math.abs(c.vr);
    if (spec.softLanding && c.mainOn) { vT = Math.min(vT, 1.8); cemit(c, "soft-landing", "retro-rockets fire about 1 m above ground"); }
    const ok = vT < 9 && c.mainOn;
    const where = spec.landing === "ocean" && !c.escape ? "Splashdown" : "Touchdown";
    c.result = { ok, vTouch: vT, reason: ok ? `${where} at ${vT.toFixed(1)} m/s. Peak ${c.peakG.toFixed(1)} g, peak heat flux ${(c.peakFlux / 1e6).toFixed(2)} MW/m2.` : "Hit the surface without the main parachutes open." };
    c.phase = ok ? "landed" : "crashed";
    cemit(c, ok ? (spec.landing === "ocean" ? "splashdown" : "landing") : "crash", c.result.reason);
    if (ok) cemit(c, "recovery", spec.landing === "ocean" ? "recovery ship and helicopters" : "ground recovery teams");
  }
}

/* ============================================== Shuttle glide ============================================== */

// Reference entry profile (approximate, scripted): time from entry interface (s), altitude (km), speed (m/s).
const GLIDE_KEYS: [number, number, number][] = [
  [0, 122, 7400], [150, 108, 7400], [330, 88, 7050], [510, 74, 6200], [690, 64, 4700], [870, 54, 3100],
  [1050, 44, 1900], [1230, 34, 1150], [1380, 25, 780], [1500, 16, 420], [1620, 8, 290], [1700, 3, 210], [1745, 0.15, 150], [1760, 0, 95],
];
export type Glide = { t: number; alt: number; speed: number; mach: number; q: number; heatFlux: number; aoa: number; bank: number; phase: string; blackout: boolean; ld: number; gLoad: number; done: boolean; events: { id: string; t: number }[]; done_: Set<string> };
export const GLIDE_DURATION = GLIDE_KEYS[GLIDE_KEYS.length - 1][0];
export function createGlide(): Glide {
  return { t: 0, alt: 122000, speed: 7400, mach: 25, q: 0, heatFlux: 0, aoa: 40, bank: 0, phase: "entry interface", blackout: false, ld: 1, gLoad: 0, done: false, events: [], done_: new Set() };
}
function sm(x: number) { return x * x * (3 - 2 * x); }
export function glideAt(t: number) {
  const k = GLIDE_KEYS;
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1][0]) i++;
  const u = sm(Math.max(0, Math.min(1, (t - k[i][0]) / (k[i + 1][0] - k[i][0]))));
  return { alt: (k[i][1] + (k[i + 1][1] - k[i][1]) * u) * 1000, speed: k[i][2] + (k[i + 1][2] - k[i][2]) * u };
}
export function stepGlide(g: Glide, dt: number) {
  if (g.done) return;
  g.t = Math.min(GLIDE_DURATION, g.t + dt);
  const s = glideAt(g.t);
  const s2 = glideAt(Math.min(GLIDE_DURATION, g.t + 1));
  g.alt = s.alt; g.speed = s.speed;
  P.atmosphere(g.alt, CAIR);
  g.mach = g.speed / CAIR.a;
  g.q = P.dynamicPressure(CAIR.rho, g.speed);
  g.heatFlux = P.stagnationHeatFlux(CAIR.rho, 0.6, g.speed) * 0.5; // approximate leading-edge/nose scale factor
  g.aoa = g.mach > 12 ? 40 : g.mach > 2 ? 40 - ((12 - g.mach) / 10) * 25 : Math.max(8, 15 - (2 - g.mach) * 4);
  g.ld = g.mach > 5 ? 1.1 : g.mach > 1 ? 1.5 + (5 - g.mach) * 0.1 : 3 + (1 - Math.min(1, g.mach)) * 1.5;
  g.bank = g.t > 200 && g.t < 1300 ? Math.sin(g.t / 120) * 70 : 0; // bank reversals dissipate energy
  g.gLoad = Math.max(0, (Math.abs(s2.speed - s.speed) + 0.0) / P.G0 * 0.8) + (g.q / (28000)) * 0.8;
  g.blackout = g.speed > 3000 && g.alt < 90000 && g.alt > 40000;
  g.phase = g.t < 120 ? "entry interface" : g.t < 1230 ? "hypersonic entry (S-turns)" : g.t < 1500 ? "TAEM" : g.t < 1700 ? "heading alignment / final glide" : g.alt > 40 ? "flare & gear" : "rollout";
  const ge = (id: string, cond: boolean) => { if (cond && !g.done_.has(id)) { g.done_.add(id); g.events.push({ id, t: g.t }); } };
  ge("shuttle-glide", g.t > 1);
  ge("blackout", g.blackout);
  ge("taem", g.t > 1230);
  ge("gear", g.alt < 100 && g.t > 1700);
  if (g.t >= GLIDE_DURATION) { g.done = true; ge("shuttle-landing", true); }
}

/** Build the returning booster from the ascent state at its separation. which: "core" (first stage) or "side" (strap-on boosters). */
export function boosterFromFlight(f: { spec: VehicleSpec; opt: { landing: string; latDeg: number; azDeg: number }; alt: number; vr: number; vt: number; r: number; psi: number }, which: "core" | "side"): BoosterState | null {
  const spec = f.spec;
  const rec = spec.recovery;
  if (!rec) return null;
  const w = P.OMEGA_EARTH * f.r * Math.cos(f.opt.latDeg * P.DEG) * Math.sin(f.opt.azDeg * P.DEG);
  const vh = f.vt - w;
  const st = { alt: f.alt, vr: f.vr, vh, psiDeg: f.psi };
  if (which === "side") {
    const b = spec.stages[0].boosters!;
    return createBooster(spec, st, "pad", (b.landingReserve ?? 0) / b.count, b.dry / b.count);
  }
  const s0 = spec.stages[rec.stage];
  const mode = (f.opt.landing === "pad" ? (rec.mode === "catch" ? "catch" : "pad") : f.opt.landing === "ship" ? "ship" : rec.mode) as "pad" | "ship" | "catch";
  const factor = mode === "pad" && rec.mode !== "catch" ? 1.65 : 1;
  return createBooster(spec, st, mode, (s0.reserve ?? 0) * factor, s0.dry + (rec.dryExtra ?? 0));
}
