// Ascent simulator: planar, inertial polar coordinates (r, theta, vr, vt) around a spherical rotating-atmosphere Earth.
// Educational model: one effective Isp pair per stage, constant mass flow (solids use a thrust profile),
// zero-angle-of-attack gravity turn through the first stage, linear-tangent steering above, apogee/perigee cut-offs.
import * as P from "./physics.ts";
import type { VehicleSpec, StageSpec } from "./vehicles.ts";
import { TUNED } from "./tuned.ts";

export type Program = { tVert: number; kickDeg: number; kickDur: number; kUpper: number };
export const DEFAULT_PROGRAM: Program = { tVert: 8, kickDeg: 2.5, kickDur: 6, kUpper: 0.003 };

export type FailureInject = { t: number; thrustFrac: number; label?: string } | null;
export type Landing = "expendable" | "ship" | "pad";
export type FlightOptions = {
  payload?: number;
  latDeg?: number;
  azDeg?: number;
  targetAltKm?: number;
  landing?: Landing;
  program?: Partial<Program>;
  failure?: FailureInject;
  bucket?: boolean; // allow max-Q throttle bucket (default true)
  minPerigeeKm?: number;
};

export type Phase = "pad" | "ascent" | "coast" | "circ" | "orbit" | "failed" | "crashed";
export type FlightEvent = { id: string; t: number; info?: string };
export type Result = { ok: boolean; reason: string; code: string };

export type Flight = {
  spec: VehicleSpec;
  opt: Required<Pick<FlightOptions, "payload" | "latDeg" | "azDeg" | "targetAltKm" | "landing" | "minPerigeeKm">> & { bucket: boolean; failure: FailureInject };
  program: Program;
  t: number;
  phase: Phase;
  // state
  r: number; th: number; vr: number; vt: number;
  stage: number; prop: number; bProp: number; bOn: boolean; bBurned: number; bTotal: number;
  fairingOn: boolean; burning: boolean; ign: number; sepTimer: number; igniteTimer: number; coastStart: number;
  upper: boolean; pitchRate: number; tU: number; psi0: number; psiPrev: number; liftoffT: number;
  // outputs
  alt: number; speed: number; speedInertial: number; vAir: number; vSurfRadial: number; q: number; mach: number;
  thrust: number; drag: number; mass: number; accel: number; gForce: number; psi: number; fpa: number; throttle: number; rho: number;
  qMax: number; qMaxT: number; gMax: number; maxQDone: boolean; bucketActive: boolean;
  dvThrust: number; dvGravity: number; dvDrag: number; dvSteer: number;
  orbit: P.OrbitElements;
  propFrac: number; stageProp0: number;
  events: FlightEvent[];
  result: Result | null;
  noLiftoffEmitted: boolean;
  fmh: number;
  done: Set<string>;
};

const SOLID_PROFILE = [1.25, 1.2, 1.1, 0.95, 0.9, 1.0, 1.02, 0.95, 0.7, 0.3];
const SOLID_MEAN_INV = (() => {
  const n = 1000;
  let s = 0;
  for (let i = 0; i < n; i++) s += 1 / solidProfile((i + 0.5) / n);
  return s / n;
})();
function solidProfile(f: number) {
  const x = Math.min(0.9999, Math.max(0, f)) * (SOLID_PROFILE.length - 1);
  const i = Math.floor(x);
  const a = SOLID_PROFILE[i];
  const b = SOLID_PROFILE[i + 1];
  return a + (b - a) * (x - i);
}

export function defaultProgram(spec: VehicleSpec): Program {
  return { ...DEFAULT_PROGRAM, ...(TUNED[spec.id] ?? {}) };
}

function stageReserve(spec: VehicleSpec, i: number, landing: Landing) {
  const s = spec.stages[i];
  if (landing === "expendable" || !s.reserve) return 0;
  return s.reserve * (landing === "pad" && spec.recovery?.mode !== "catch" ? 1.65 : 1);
}
function boosterReserve(spec: VehicleSpec, landing: Landing) {
  const b = spec.stages[0].boosters;
  if (!b || landing === "expendable" || !b.landingReserve) return 0;
  return b.landingReserve;
}

export function createFlight(spec: VehicleSpec, o: FlightOptions = {}): Flight {
  const opt = {
    payload: o.payload ?? spec.payload,
    latDeg: o.latDeg ?? spec.latDeg,
    azDeg: o.azDeg ?? spec.azDeg,
    targetAltKm: o.targetAltKm ?? spec.targetAltKm,
    landing: o.landing ?? (spec.recovery ? (spec.recovery.mode === "ship" ? "ship" : "pad") : "expendable"),
    minPerigeeKm: o.minPerigeeKm ?? 140,
    bucket: o.bucket ?? true,
    failure: o.failure === undefined ? (spec.scriptedFailure ? { t: spec.scriptedFailure.t, thrustFrac: spec.scriptedFailure.thrustFrac, label: spec.scriptedFailure.label } : null) : o.failure,
  };
  const program = { ...defaultProgram(spec), ...(o.program ?? {}) };
  const s0 = spec.stages[0];
  const b = s0.boosters;
  const vt0 = P.rotationSpeed(opt.latDeg) * Math.sin(opt.azDeg * P.DEG);
  const f: Flight = {
    spec, opt, program,
    t: -6, phase: "pad",
    r: P.R_EARTH, th: 0, vr: 0, vt: vt0,
    stage: 0, prop: s0.prop, bProp: b ? b.prop : 0, bOn: !!b, bBurned: 0, bTotal: b ? b.prop : 0,
    fairingOn: spec.fairingMass > 0, burning: false, ign: 0, sepTimer: -1, igniteTimer: -1, coastStart: 0,
    upper: false, pitchRate: 0.8, tU: 0, psi0: 90, psiPrev: 90, liftoffT: -1,
    alt: 0, speed: 0, speedInertial: vt0, vAir: 0, vSurfRadial: 0, q: 0, mach: 0,
    thrust: 0, drag: 0, mass: 0, accel: 0, gForce: 1, psi: 90, fpa: 90, throttle: 0, rho: P.RHO0,
    qMax: 0, qMaxT: 0, gMax: 1, maxQDone: false, bucketActive: false,
    dvThrust: 0, dvGravity: 0, dvDrag: 0, dvSteer: 0,
    orbit: P.orbitFromState(P.R_EARTH, 0, vt0),
    propFrac: 1, stageProp0: s0.prop,
    events: [], result: null, noLiftoffEmitted: false, fmh: 0, done: new Set<string>(),
  };
  f.mass = totalMass(f);
  return f;
}

export function totalMass(f: Flight) {
  const sp = f.spec;
  let m = f.opt.payload + (f.fairingOn ? sp.fairingMass : 0);
  for (let i = f.stage + 1; i < sp.stages.length; i++) m += sp.stages[i].dry + sp.stages[i].prop;
  const s = sp.stages[f.stage];
  m += s.dry + f.prop;
  if (f.bOn && s.boosters) m += s.boosters.dry + f.bProp;
  return m;
}

function emit(f: Flight, id: string, info?: string) {
  f.done.add(id);
  f.events.push({ id, t: f.t, info });
}

/** Time to apogee (s) for a bound orbit from the current state; 0 if already at/after apogee on the way down. */
export function timeToApogee(a: number, e: number, r: number, vr: number) {
  if (!(e > 1e-6) || !isFinite(a)) return 0;
  const p = a * (1 - e * e);
  const c = Math.max(-1, Math.min(1, (p / r - 1) / e));
  let nu = Math.acos(c);
  if (vr < 0) nu = 2 * Math.PI - nu;
  const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
  let M = E - e * Math.sin(E);
  M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const n = Math.sqrt(P.MU_EARTH / (a * a * a));
  return ((Math.PI - M + 2 * Math.PI) % (2 * Math.PI)) / n;
}

const air = { rho: 0, p: 0, T: 0, a: 0 };

function currentThrust(f: Flight, dtForConsume: number, consume: boolean) {
  const sp = f.spec;
  const s: StageSpec = sp.stages[f.stage];
  const pAmb = f.alt > 0 ? air.p : P.P0;
  let tCore = 0;
  let mdotCore = 0;
  let tB = 0;
  let mdotB = 0;
  const b = s.boosters;
  if (f.ign > 0 && (f.burning || f.phase === "pad")) {
    const ispC = P.ispAtPressure(s.ispVac, s.ispSL, pAmb);
    mdotCore = s.thrustVac / (s.ispVac * P.G0);
    tCore = mdotCore * ispC * P.G0;
    if (f.bOn && b && f.bProp > 0 && f.stage === 0) {
      const ispB = P.ispAtPressure(b.ispVac, b.ispSL, pAmb);
      const frac = f.bTotal > 0 ? f.bBurned / f.bTotal : 0;
      const nominal = b.prop / b.burnTime;
      const rate = b.solid ? (nominal / SOLID_MEAN_INV) * solidProfile(frac) : nominal;
      mdotB = rate;
      tB = mdotB * ispB * P.G0 * f.ign;
      if (f.phase === "pad") mdotB = 0;
    }
  }
  // throttle logic (core only)
  let thr = 1;
  if (f.bOn && b && b.coreThrottle !== undefined && f.stage === 0) thr = b.coreThrottle;
  f.bucketActive = false;
  if (s.bucket && f.opt.bucket && f.stage === 0 && f.mach > 0.8 && f.mach < 1.9 && f.alt < 30000 && f.phase !== "pad") {
    thr = Math.min(thr, s.bucket);
    f.bucketActive = true;
  }
  if (s.maxG && f.phase !== "pad" && tCore > 0) {
    const allowed = (s.maxG * P.G0 * f.mass - tB) / tCore;
    thr = Math.min(thr, Math.max(0.35, allowed));
  }
  let fail = 1;
  const fl = f.opt.failure;
  if (fl && f.t >= fl.t && f.stage === 0) fail = fl.thrustFrac;
  const ign = f.ign;
  tCore *= thr * fail * ign;
  mdotCore *= thr * fail * ign;
  tB *= fail < 1 && fl && fl.thrustFrac === 0 ? 0 : 1;
  f.throttle = thr * fail;
  if (consume) {
    f.prop = Math.max(0, f.prop - mdotCore * dtForConsume);
    if (mdotB > 0) {
      const used = Math.min(f.bProp, mdotB * dtForConsume);
      f.bProp -= used;
      f.bBurned += used;
    }
  }
  return tCore + tB;
}

function pitchCommand(f: Flight, w: number, dt: number): number {
  if (f.phase === "pad") return 90;
  if (f.phase === "circ") return Math.atan2(f.vr, f.vt) / P.DEG;
  const pr = f.program;
  const tl = f.t - f.liftoffT;
  if (!f.upper) {
    if (tl < pr.tVert) return 90;
    if (tl < pr.tVert + pr.kickDur) return 90 - (pr.kickDeg * (tl - pr.tVert)) / pr.kickDur;
    const vtRel = f.vt - w;
    if (Math.hypot(f.vr, vtRel) < 25) return f.psiPrev;
    // pitch-rate limiter (vehicles cannot rotate arbitrarily fast): ~0.8 deg/s
    return Math.max(Math.atan2(f.vr, vtRel) / P.DEG, f.psiPrev - f.pitchRate * dt);
  }
  const tn = Math.tan(f.psi0 * P.DEG) - pr.kUpper * (f.t - f.tU);
  return Math.max(-3, Math.min(90, Math.atan(tn) / P.DEG));
}

function startUpper(f: Flight) {
  if (f.upper) return;
  f.upper = true;
  f.tU = f.t;
  f.psi0 = Math.max(-2, Math.min(89, Math.atan2(f.vr, f.vt) / P.DEG));
}

function finish(f: Flight, ok: boolean, code: string, reason: string, phase: Phase) {
  f.result = { ok, code, reason };
  f.phase = phase;
  f.burning = false;
  emit(f, ok ? "orbit-reached" : "failure", reason);
}

/** Advance the flight by dt seconds (dt is capped internally by phase for accuracy). */
export function step(f: Flight, dtReq: number) {
  if (f.result && (f.phase === "failed" || f.phase === "crashed")) return;
  if (f.phase === "orbit") {
    // coast on an orbit: plain two-body propagation
    advance(f, Math.min(dtReq, 2));
    return;
  }
  const dt = f.burning || f.alt < 150000 ? Math.min(dtReq, 0.1) : Math.min(dtReq, 2);
  advance(f, dt);
}

function advance(f: Flight, dt: number) {
  const sp = f.spec;
  const s = sp.stages[f.stage];
  const lastStage = f.stage === sp.stages.length - 1;
  f.alt = f.r - P.R_EARTH;
  const w = P.OMEGA_EARTH * f.r * Math.cos(f.opt.latDeg * P.DEG) * Math.sin(f.opt.azDeg * P.DEG);
  const vtRel = f.vt - w;
  const vAir = Math.hypot(f.vr, vtRel);
  P.atmosphere(f.alt, air);
  f.rho = air.rho;
  f.vAir = vAir;
  f.mach = air.a > 0 ? vAir / air.a : 0;
  f.q = P.dynamicPressure(air.rho, vAir);
  f.fmh = 0.5 * air.rho * vAir * vAir * vAir;
  f.mass = totalMass(f);
  f.speed = vAir;
  f.speedInertial = Math.hypot(f.vr, f.vt);
  f.vSurfRadial = f.vr;

  // ---- pre-launch clock
  if (f.phase === "pad") {
    if (f.t >= -3) f.ign = Math.min(1, (f.t + 3) / 2.5);
    f.burning = f.ign > 0;
    if (f.t >= -3 && f.t - dt < -3) emit(f, "engine-ignition");
    const thr = currentThrust(f, dt, true);
    f.thrust = thr;
    f.t += dt;
    if (f.t >= 0) {
      if (thr >= f.mass * P.G0 * 1.0) {
        f.phase = "ascent";
        f.pitchRate = Math.max(0.7, Math.min(2.2, (0.6 * thr) / (f.mass * P.G0)));
        f.liftoffT = 0;
        f.t = 0;
        emit(f, "hold-down-release");
        emit(f, "liftoff");
        // boosters (solids) are lit at T-0
        f.bOn = !!s.boosters;
      } else if (!f.noLiftoffEmitted) {
        f.noLiftoffEmitted = true;
        finish(f, false, "twr", `Thrust ${(thr / 1e6).toFixed(2)} MN is below weight ${(f.mass * P.G0 / 1e6).toFixed(2)} MN: the vehicle cannot lift off (TWR < 1).`, "failed");
      }
    }
    f.gForce = 1;
    return;
  }

  // ---- timers: stage separation & ignition
  if (f.sepTimer >= 0) {
    f.sepTimer -= dt;
    if (f.sepTimer < 0) separateStage(f);
  }
  if (f.igniteTimer >= 0) {
    f.igniteTimer -= dt;
    if (f.igniteTimer < 0) {
      f.burning = true;
      f.ign = 1;
      emit(f, f.phase === "circ" ? "circularisation" : "s2-burn", sp.stages[f.stage].name);
    }
  }

  // ---- guidance
  const psiCmd = pitchCommand(f, w, dt);
  f.psiPrev = psiCmd;
  f.psi = psiCmd;
  f.fpa = Math.atan2(f.vr, f.vt) / P.DEG;

  // events tied to ascent
  const tl = f.t - f.liftoffT;
  if (f.alt >= 130 && !emitted(f, "tower-clear")) emit(f, "tower-clear");
  if (!f.upper && tl >= f.program.tVert && !emitted(f, "roll-pitch")) emit(f, "roll-pitch", `kick ${f.program.kickDeg.toFixed(1)} deg`);
  if (f.q > f.qMax) { f.qMax = f.q; f.qMaxT = f.t; }
  if (!f.maxQDone && f.qMax > 5000 && f.q < f.qMax * 0.93) {
    f.maxQDone = true;
    emit(f, "max-q", `${(f.qMax / 1000).toFixed(1)} kPa at T+${f.qMaxT.toFixed(0)} s`);
  }
  if (f.q > sp.qLimit * 1.25 && f.phase === "ascent") {
    finish(f, false, "maxq", `Dynamic pressure reached ${(f.q / 1000).toFixed(0)} kPa, beyond the structural limit (~${(sp.qLimit / 1000).toFixed(0)} kPa). The vehicle broke up. Throttle back or pitch over earlier.`, "failed");
    return;
  }
  if (f.fairingOn && (sp.fairingAltKm ? f.alt > sp.fairingAltKm * 1000 : f.alt > 80000 && f.fmh < 1135)) {
    f.fairingOn = false;
    emit(f, "fairing-jettison", `${Math.round(sp.fairingMass)} kg`);
  }

  // ---- thrust & forces
  const wasBucket = f.bucketActive;
  const thrust = f.burning ? currentThrust(f, dt, true) : 0;
  if (f.bucketActive && !wasBucket) emit(f, "throttle-down");
  if (!f.bucketActive && wasBucket) emit(f, "throttle-up");
  f.thrust = thrust;
  const cd = P.cdVsMach(f.mach);
  const drag = f.q * cd * sp.frontalArea;
  f.drag = vAir > 1 ? drag : 0;
  const m = f.mass;
  const psiR = psiCmd * P.DEG;
  const Tr = thrust * Math.sin(psiR);
  const Tt = thrust * Math.cos(psiR);
  const Dr = vAir > 1 ? (-f.drag * f.vr) / vAir : 0;
  const Dt = vAir > 1 ? (-f.drag * vtRel) / vAir : 0;
  const Ar = (Tr + Dr) / m;
  const At = (Tt + Dt) / m;
  f.accel = Math.hypot(Ar, At);
  f.gForce = f.accel / P.G0;
  if (f.gForce > f.gMax) f.gMax = f.gForce;

  // loss accounting
  const g = P.gravityAt(f.alt);
  f.dvThrust += (thrust / m) * dt;
  f.dvGravity += g * Math.max(0, Math.sin(f.fpa * P.DEG)) * dt;
  f.dvDrag += (f.drag / m) * dt;
  if (thrust > 0) {
    const vI = Math.hypot(f.vr, f.vt);
    const cosA = vI > 1 ? (f.vr * Math.sin(psiR) + f.vt * Math.cos(psiR)) / vI : 1;
    f.dvSteer += (thrust / m) * (1 - Math.max(-1, Math.min(1, cosA))) * dt;
  }

  // ---- integrate (RK4 with constant applied acceleration)
  rk4(f, Ar, At, dt);
  f.t += dt;
  f.alt = f.r - P.R_EARTH;
  f.orbit = P.orbitFromState(f.r, f.vr, f.vt);

  // ---- ground contact
  if (f.alt < 0 && f.vr < 0 && f.phase !== "orbit") {
    finish(f, false, "crash", f.liftoffT >= 0 && f.t - f.liftoffT < 30 ? "The vehicle fell back and hit the ground (engines failed or thrust-to-weight too low)." : "The vehicle came back down before reaching orbit.", "crashed");
    return;
  }

  // ---- booster depletion
  if (f.bOn && s.boosters) {
    const res = f.stage === 0 ? boosterReserve(sp, f.opt.landing) : 0;
    if (f.bProp <= res + 1) {
      f.bOn = false;
      emit(f, "booster-sep", s.boosters.name);
      f.bProp = 0;
      if (f.alt > 25000 || sp.stages.length > 1) startUpper(f);
    }
  }
  if (!f.upper && f.alt > 85000) startUpper(f);

  // ---- engine cut-off logic
  if (f.burning) {
    const res = stageReserve(sp, f.stage, f.opt.landing);
    let cut = f.prop <= res + 1;
    let why = "depleted";
    if (lastStage && !cut) {
      const o = f.orbit;
      if (f.phase === "circ") {
        if (o.bound && o.perigeeKm >= f.opt.targetAltKm - 3) { cut = true; why = "target"; }
      } else if (s.restart) {
        if (o.bound && o.apogeeKm >= f.opt.targetAltKm && f.alt > 100000) { cut = true; why = "apogee"; }
      } else if (o.bound && o.perigeeKm >= f.opt.targetAltKm - 3 && f.alt > 100000) { cut = true; why = "target"; }
    }
    if (cut) cutoff(f, lastStage, why);
  }

  // ---- final-stage coast / circularisation / result
  if (f.phase === "coast") {
    const o = f.orbit;
    if (o.apogeeKm < f.opt.minPerigeeKm) {
      finish(f, false, "apogee", `Apogee ${o.apogeeKm.toFixed(0)} km is too low to circularise.`, "failed");
      return;
    }
    const rp = o.rp;
    const ra = o.ra;
    const dvC = P.circularisationDv(rp, ra);
    const accel = (s.thrustVac / f.mass) || 1;
    const tBurn = dvC / accel;
    const tta = timeToApogee(o.a, o.e, f.r, f.vr);
    if (f.prop > 1 && tta <= tBurn / 2 + 0.2) {
      f.phase = "circ";
      f.igniteTimer = 0.01;
    } else if (f.prop <= 1) {
      finish(f, false, "dv", `Out of propellant on a ${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km orbit: not enough delta-v to circularise.`, "failed");
    }
  }
  f.propFrac = f.stageProp0 > 0 ? f.prop / f.stageProp0 : 0;
}

function emitted(f: Flight, id: string) {
  return f.done.has(id);
}

function cutoff(f: Flight, lastStage: boolean, why: string) {
  f.burning = false;
  f.ign = 0;
  const sp = f.spec;
  if (!lastStage) {
    emit(f, f.stage === 0 ? "meco" : "seco", sp.stages[f.stage].name);
    f.sepTimer = 2.0;
    return;
  }
  emit(f, "seco", why);
  const o = P.orbitFromState(f.r, f.vr, f.vt);
  f.orbit = o;
  if (f.phase === "circ" || (o.bound && o.perigeeKm >= f.opt.minPerigeeKm)) {
    if (o.bound && o.perigeeKm >= f.opt.minPerigeeKm) {
      emit(f, "payload-sep", `${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km`);
      finish(f, true, "orbit", `Orbit reached: ${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km.`, "orbit");
    } else {
      finish(f, false, "dv", `Circularisation burn ended on ${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km: perigee too low.`, "failed");
    }
    return;
  }
  if (sp.stages[f.stage].restart && o.bound && o.apogeeKm >= f.opt.minPerigeeKm) {
    f.phase = "coast";
    f.coastStart = f.t;
    emit(f, "coast", `${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km`);
    return;
  }
  finish(f, false, "dv", `Out of delta-v: ended on ${o.bound ? o.perigeeKm.toFixed(0) + " x " + o.apogeeKm.toFixed(0) + " km" : "an escape path"}; perigee below ${f.opt.minPerigeeKm} km.`, "failed");
}

function separateStage(f: Flight) {
  const sp = f.spec;
  f.sepTimer = -1;
  if (f.stage >= sp.stages.length - 1) return;
  f.stage++;
  f.prop = sp.stages[f.stage].prop;
  f.stageProp0 = f.prop;
  f.bOn = false;
  f.bProp = 0;
  startUpper(f);
  emit(f, "stage-sep", `${sp.stages[f.stage - 1].name} away`);
  f.igniteTimer = 1.0;
  f.ign = 0;
}

function rk4(f: Flight, Ar: number, At: number, dt: number) {
  const mu = P.MU_EARTH;
  let r = f.r, th = f.th, vr = f.vr, vt = f.vt;
  // derivatives: dr=vr, dth=vt/r, dvr=vt^2/r - mu/r^2 + Ar, dvt=-vr*vt/r + At
  const d1r = vr, d1th = vt / r, d1vr = (vt * vt) / r - mu / (r * r) + Ar, d1vt = (-vr * vt) / r + At;
  let r2 = r + 0.5 * dt * d1r, vr2 = vr + 0.5 * dt * d1vr, vt2 = vt + 0.5 * dt * d1vt;
  const d2r = vr2, d2th = vt2 / r2, d2vr = (vt2 * vt2) / r2 - mu / (r2 * r2) + Ar, d2vt = (-vr2 * vt2) / r2 + At;
  r2 = r + 0.5 * dt * d2r; vr2 = vr + 0.5 * dt * d2vr; vt2 = vt + 0.5 * dt * d2vt;
  const d3r = vr2, d3th = vt2 / r2, d3vr = (vt2 * vt2) / r2 - mu / (r2 * r2) + Ar, d3vt = (-vr2 * vt2) / r2 + At;
  r2 = r + dt * d3r; vr2 = vr + dt * d3vr; vt2 = vt + dt * d3vt;
  const d4r = vr2, d4th = vt2 / r2, d4vr = (vt2 * vt2) / r2 - mu / (r2 * r2) + Ar, d4vt = (-vr2 * vt2) / r2 + At;
  f.r = r + (dt / 6) * (d1r + 2 * d2r + 2 * d3r + d4r);
  f.th = th + (dt / 6) * (d1th + 2 * d2th + 2 * d3th + d4th);
  f.vr = vr + (dt / 6) * (d1vr + 2 * d2vr + 2 * d3vr + d4vr);
  f.vt = vt + (dt / 6) * (d1vt + 2 * d2vt + 2 * d3vt + d4vt);
}

/* ------------------------------ headless run + auto-tune ------------------------------ */

export type RunSummary = {
  ok: boolean; code: string; reason: string; tEnd: number;
  perigeeKm: number; apogeeKm: number; qMax: number; gMax: number;
  dvThrust: number; dvGravity: number; dvDrag: number; dvSteer: number; propLeft: number; stage: number;
  apogeeAtStageSepKm: number;
};

export function runHeadless(spec: VehicleSpec, o: FlightOptions = {}, dt = 0.2, maxT = 7200): { flight: Flight; summary: RunSummary } {
  const f = createFlight(spec, o);
  let apSep = NaN;
  let guard = 0;
  while (!f.result && f.t < maxT && guard++ < 200000) {
    const prevStage = f.stage;
    step(f, f.phase === "coast" ? 2 : dt);
    if (f.stage !== prevStage && isNaN(apSep)) apSep = f.orbit.apogeeKm;
  }
  if (!f.result) finish(f, false, "timeout", "Simulation timed out before reaching orbit.", "failed");
  const o2 = f.orbit;
  return {
    flight: f,
    summary: {
      ok: f.result!.ok, code: f.result!.code, reason: f.result!.reason, tEnd: f.t,
      perigeeKm: o2.perigeeKm, apogeeKm: o2.apogeeKm, qMax: f.qMax, gMax: f.gMax,
      dvThrust: f.dvThrust, dvGravity: f.dvGravity, dvDrag: f.dvDrag, dvSteer: f.dvSteer,
      propLeft: f.prop, stage: f.stage, apogeeAtStageSepKm: apSep,
    },
  };
}

function score(s: RunSummary, spec: VehicleSpec, tgtKm: number) {
  if (s.ok) return 1000 + s.propLeft / 1000 - Math.max(0, s.qMax - spec.qLimit) / 1000;
  if (s.code === "maxq") return -500 + s.tEnd * 0.5 - s.qMax / 1000;
  const per = isFinite(s.perigeeKm) ? s.perigeeKm : -6000;
  const apo = isFinite(s.apogeeKm) ? Math.min(s.apogeeKm, 3 * tgtKm + 500) : 0;
  return per + 0.2 * apo - (s.code === "crash" ? 2000 : 0) - (s.code === "twr" ? 4000 : 0);
}

/** Search kick angle and upper-stage tangent rate for the best ascent (used by the workshop and to generate TUNED). */
export function autoTune(spec: VehicleSpec, o: FlightOptions = {}, dt = 0.2): { program: Program; summary: RunSummary } {
  const base = { ...defaultProgram(spec), ...(o.program ?? {}) };
  let best = { program: base, score: -Infinity, summary: null as RunSummary | null };
  const tryP = (p: Program) => {
    const { summary } = runHeadless(spec, { ...o, program: p }, dt);
    const sc = score(summary, spec, o.targetAltKm ?? spec.targetAltKm);
    if (sc > best.score) best = { program: p, score: sc, summary };
  };
  const kicks = [0.12, 0.25, 0.45, 0.8, 1.3, 2, 3.2, 5, 8, 12, 18, 26];
  const ks = [0.0006, 0.0011, 0.0018, 0.0028, 0.0042, 0.0065, 0.01];
  for (const tVert of [3, 6, 10, 15]) for (const kickDeg of kicks) for (const kUpper of ks) tryP({ ...base, tVert, kickDeg, kUpper });
  // refine
  for (let it = 0; it < 3; it++) {
    const c = best.program;
    const sk = 0.5 / (it + 1);
    for (const dk of [-sk, 0, sk]) for (const mul of [0.8, 0.9, 1, 1.1, 1.25]) {
      tryP({ ...c, kickDeg: Math.max(0.05, c.kickDeg * (1 + dk)), kUpper: c.kUpper * mul });
    }
    for (const tv of [-2, 2]) tryP({ ...c, tVert: Math.max(2, c.tVert + tv) });
    for (const kd of [3, 12, 20]) tryP({ ...c, kickDur: kd });
  }
  return { program: best.program, summary: best.summary! };
}
