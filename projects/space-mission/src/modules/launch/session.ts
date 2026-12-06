// Session controller: glues the pure simulators into one playable timeline (countdown -> ascent -> returns).
// No React, no DOM: unit-testable. All per-frame work reuses preallocated buffers.
import * as P from "./physics.ts";
import type { VehicleSpec } from "./vehicles.ts";
import { createFlight, step, type Flight, type FlightOptions } from "./sim.ts";
import { boosterFromFlight, stepBooster, createBooster, createCapsuleFromOrbit, deorbit, stepCapsule, createEscape, capsuleById, createGlide, stepGlide, type BoosterState, type Capsule, type Glide } from "./returnsim.ts";

export type Mode = "prelaunch" | "ascent" | "capsule" | "glide" | "ended";
export type Ended = { ok: boolean; title: string; detail: string; cardId?: string };
export type LogEntry = { t: number; label: string; step: string };

/** Countdown milestones (seconds relative to T-0) that map onto Explain cards. */
export const MILESTONES: { id: string; t: number }[] = [
  { id: "launch:step-rollout", t: -172800 },
  { id: "launch:step-pad-ops", t: -129600 },
  { id: "launch:step-countdown-checklist", t: -86400 },
  { id: "launch:step-launch-commit-criteria", t: -43200 },
  { id: "launch:step-propellant-loading", t: -14400 },
  { id: "launch:step-go-no-go-poll", t: -2700 },
  { id: "launch:step-terminal-count", t: -600 },
];
export const POLL_STATIONS = ["Flight director", "Propulsion", "Guidance & flight software", "Structures & recovery", "Range safety", "Weather officer", "Ground systems", "Payload / crew"];

export const HIST_N = 600;
export type Hist = { n: number; every: number; next: number; t: Float32Array; alt: Float32Array; speed: Float32Array; g: Float32Array; q: Float32Array; fuel: Float32Array; apo: Float32Array; peri: Float32Array; stage: Uint8Array };
function newHist(): Hist {
  const F = () => new Float32Array(HIST_N);
  return { n: 0, every: 1, next: -1e9, t: F(), alt: F(), speed: F(), g: F(), q: F(), fuel: F(), apo: F(), peri: F(), stage: new Uint8Array(HIST_N) };
}
function histPush(h: Hist, f: Flight) {
  if (f.t < h.next) return;
  if (h.n >= HIST_N) {
    // decimate: keep every other sample, double the interval
    const keep = (a: Float32Array | Uint8Array) => { for (let i = 0; i < HIST_N / 2; i++) a[i] = a[i * 2]; };
    keep(h.t); keep(h.alt); keep(h.speed); keep(h.g); keep(h.q); keep(h.fuel); keep(h.apo); keep(h.peri); keep(h.stage);
    h.n = HIST_N / 2;
    h.every *= 2;
  }
  const i = h.n++;
  h.t[i] = f.t; h.alt[i] = f.alt / 1000; h.speed[i] = f.speedInertial / 1000; h.g[i] = f.gForce; h.q[i] = f.q / 1000;
  h.fuel[i] = f.propFrac * 100;
  h.apo[i] = Math.min(f.orbit.apogeeKm, 2000); h.peri[i] = Math.max(-200, f.orbit.perigeeKm);
  h.stage[i] = f.stage;
  h.next = f.t + h.every;
}

export const TRAIL_N = 400;
export type Session = {
  spec: VehicleSpec; opts: FlightOptions; missionId: string | null;
  mode: Mode; paused: boolean; warp: number; slow: number; auto: boolean; dwell: number;
  // prelaunch
  clock: number; msIdx: number; pollN: number; holdAtMilestone: boolean; weatherRisk: number;
  flight: Flight; hist: Hist;
  booster: BoosterState | null; boosterKind: "core" | "side" | null; trail: Float32Array; trailN: number; trailT: number;
  capsule: Capsule | null; glide: Glide | null;
  current: string; seen: Set<string>; log: LogEntry[];
  evIdx: number; bEvIdx: number; cEvIdx: number; gEvIdx: number;
  alertT: number | null; abortAtT: number | null; abortDelay: number | null; aborted: boolean;
  orbitSent: boolean; ended: Ended | null; banner: string; bannerT: number;
  coastCompress: boolean; sepT: number; s2T: number; warpNote: string;
  cues: number; // bitmask-ish counter for audio: last whole-second of countdown spoken
  lastCue: number;
  planeOffsetMin: number;
};

export function createSession(spec: VehicleSpec, opts: FlightOptions = {}, missionId: string | null = null, planeOffsetMin = 0): Session {
  const flight = createFlight(spec, opts);
  const s: Session = {
    spec, opts, missionId,
    mode: "prelaunch", paused: false, warp: 1, slow: 1, auto: false, dwell: 0,
    clock: MILESTONES[0].t, msIdx: 0, pollN: 0, holdAtMilestone: true, weatherRisk: 0,
    flight, hist: newHist(),
    booster: null, boosterKind: null, trail: new Float32Array(TRAIL_N * 2), trailN: 0, trailT: 0,
    capsule: null, glide: null,
    current: MILESTONES[0].id, seen: new Set([MILESTONES[0].id]), log: [{ t: MILESTONES[0].t, label: "Rollout to the pad", step: MILESTONES[0].id }],
    evIdx: 0, bEvIdx: 0, cEvIdx: 0, gEvIdx: 0,
    alertT: null, abortAtT: null, abortDelay: null, aborted: false,
    orbitSent: false, ended: null, banner: "", bannerT: 0,
    coastCompress: false, sepT: -1, s2T: -1, warpNote: "",
    cues: 0, lastCue: 99999, planeOffsetMin,
  };
  return s;
}

const EVENT_STEP: Record<string, string> = {
  "engine-ignition": "launch:step-engine-ignition", "hold-down-release": "launch:step-hold-down-release", "liftoff": "launch:step-liftoff",
  "tower-clear": "launch:step-tower-clear", "roll-pitch": "launch:step-roll-pitch", "max-q": "launch:step-max-q", "throttle-down": "launch:step-throttle-down",
  "stage-sep": "launch:step-stage-sep", "booster-sep": "launch:step-stage-sep", "fairing-jettison": "launch:step-fairing-jettison", "seco": "launch:step-seco",
  "coast": "launch:step-coast", "payload-sep": "launch:step-payload-sep",
};
const BOOSTER_STEP: Record<string, string> = {
  "booster-flip": "launch:step-booster-flip", "boostback": "launch:step-boostback", "entry-burn": "launch:step-entry-burn", "grid-fins": "launch:step-grid-fins", "landing-burn": "launch:step-landing-burn",
};
const CAPSULE_STEP: Record<string, string> = {
  "capsule-deorbit": "launch:step-capsule-deorbit", "capsule-entry": "launch:step-capsule-entry", "blackout": "launch:step-blackout", "drogue": "launch:step-drogue", "main-chutes": "launch:step-main-chutes", "soft-landing": "launch:step-recovery",
};
export const EVENT_LABEL: Record<string, string> = {
  "engine-ignition": "Engine ignition", "hold-down-release": "Hold-down release", "liftoff": "Liftoff", "tower-clear": "Tower clear", "roll-pitch": "Roll & pitch programme", "max-q": "Max-Q",
  "throttle-down": "Throttle down", "throttle-up": "Throttle up", "stage-sep": "MECO & stage separation", "booster-sep": "Booster separation", "fairing-jettison": "Fairing jettison", "seco": "SECO", "coast": "Coast",
  "payload-sep": "Payload separation", "orbit-reached": "Orbit reached", "failure": "Failure",
  "booster-flip": "Booster flip", "boostback": "Boostback burn", "boostback-end": "Boostback cutoff", "entry-burn": "Entry burn", "entry-burn-end": "Entry burn end", "grid-fins": "Grid fins", "landing-burn": "Landing burn",
  "capsule-deorbit": "Deorbit burn", "capsule-entry": "Entry interface", "blackout": "Plasma blackout", "blackout-end": "Signal reacquired", "drogue": "Drogue chutes", "main-chutes": "Main parachutes", "soft-landing": "Soft-landing engines", "les-fire": "Escape system fires", "les-burnout": "Escape motor burnout",
  "shuttle-glide": "Glide begins", "taem": "TAEM", "gear": "Gear down", "shuttle-landing": "Wheels stop",
};

function note(s: Session, t: number, id: string, step: string | undefined, info?: string) {
  const label = (EVENT_LABEL[id] ?? id) + (info && info.length < 60 ? ` (${info})` : "");
  s.log.push({ t, label, step: step ?? s.current });
  if (s.log.length > 200) s.log.shift();
  if (step) { s.current = step; s.seen.add(step); }
  s.banner = EVENT_LABEL[id] ?? id; s.bannerT = 3.5;
}

export function fmtClock(sec: number) {
  const neg = sec < 0;
  const a = Math.abs(sec);
  if (a >= 86400) { const d = Math.floor(a / 86400); const h = Math.floor((a % 86400) / 3600); return `T${neg ? "-" : "+"}${d}d ${h}h`; }
  const h = Math.floor(a / 3600), m = Math.floor((a % 3600) / 60), ss = Math.floor(a % 60);
  const tenth = Math.floor((a % 1) * 10);
  const p = (n: number) => String(n).padStart(2, "0");
  return `T${neg ? "-" : "+"}${h > 0 ? p(h) + ":" : ""}${p(m)}:${p(ss)}${a < 60 ? "." + tenth : ""}`;
}

/* ---------------------------------------------------- control ---------------------------------------------------- */

/** Move to the next countdown milestone (prelaunch). Returns false when the terminal count is reached and the user should start the final count. */
export function nextMilestone(s: Session) {
  if (s.mode !== "prelaunch") return;
  if (s.msIdx < MILESTONES.length - 1) {
    s.msIdx++; s.holdAtMilestone = false; s.pollN = 0;
  } else if (s.holdAtMilestone) {
    s.holdAtMilestone = false; // start the final count
  }
}
export function startFinalCount(s: Session) {
  if (s.mode !== "prelaunch") return;
  s.msIdx = MILESTONES.length - 1;
  s.clock = Math.max(s.clock, MILESTONES[s.msIdx].t);
  s.current = MILESTONES[s.msIdx].id; s.seen.add(s.current);
  s.holdAtMilestone = false;
}

export function setWarp(s: Session, w: number) { s.warp = Math.max(1, Math.min(10, w)); }
export function setSlow(s: Session, v: number) { s.slow = v; }

function beginFlight(s: Session) {
  s.mode = "ascent";
  s.clock = -6;
  s.flight.t = -6;
}

export function scrub(s: Session, reason = "Launch scrubbed: the weather officer calls NO-GO (upper-level winds and cloud rules violated).") {
  if (s.mode === "ended") return;
  s.mode = "ended";
  s.ended = { ok: false, title: "Weather scrub", detail: reason + " The count recycles for another day. Scrubs are normal and cost nothing but time.", cardId: "launch:fail-weather-scrub" };
}

function engineCount(spec: VehicleSpec) {
  const m = /^(\d+)/.exec(spec.stages[0].engines);
  return m ? Math.max(2, parseInt(m[1], 10)) : 9;
}

export function canAbort(s: Session) {
  const cs = s.spec.capsule ? capsuleById[s.spec.capsule] : null;
  return !!cs && cs.les.thrust > 0;
}

/** ABORT: fire the launch-escape system from the present state. */
export function abort(s: Session) {
  if (s.aborted || s.mode === "ended" || s.mode === "capsule") return false;
  if (!canAbort(s)) {
    if (s.mode === "prelaunch" || s.flight.phase === "pad") {
      s.mode = "ended";
      s.ended = { ok: true, title: "Pad abort: engines safed", detail: "Uncrewed vehicle: the automatic sequence shut the engines down on the pad. No escape system is needed, the hardware is simply safed.", cardId: "launch:fail-pad-abort" };
      return true;
    }
    s.banner = "No escape system on this vehicle"; s.bannerT = 3;
    return false;
  }
  if (s.mode === "prelaunch") { startFinalCount(s); beginFlight(s); }
  const f = s.flight;
  if (f.phase === "crashed" || (f.result && f.t > f.liftoffT + 1 && f.phase !== "ascent" && f.phase !== "pad" && f.phase !== "failed")) return false;
  const cs = capsuleById[s.spec.capsule!];
  const alt = Math.max(f.alt, 0);
  s.capsule = createEscape(cs, { r: P.R_EARTH + alt + 1, th: f.th, vr: Math.max(f.vr, 1), vt: f.vt, fpaDeg: f.alt < 50 ? 89 : f.fpa });
  s.aborted = true; s.abortAtT = f.t; s.abortDelay = s.alertT != null ? Math.max(0, f.t - s.alertT) : null;
  s.mode = "capsule"; s.cEvIdx = 0;
  note(s, f.t, "les-fire", "launch:step-drogue", cs.les.name);
  return true;
}

export type TriggerId = "launch:fail-pad-abort" | "launch:fail-les" | "launch:fail-rtls-tal" | "launch:fail-engine-out" | "launch:fail-weather-scrub";
export function trigger(s: Session, id: string): string {
  const f = s.flight;
  switch (id) {
    case "launch:fail-weather-scrub": scrub(s); return "Weather scrub: count recycled.";
    case "launch:fail-pad-abort":
      if (s.mode === "prelaunch") { startFinalCount(s); s.clock = -6; beginFlight(s); }
      return abort(s) ? "Pad abort fired." : "Pad abort not available on this vehicle: engines safed instead.";
    case "launch:fail-les":
      if (s.mode === "prelaunch") return "Start the flight first, then trigger the escape.";
      return abort(s) ? "Launch escape fired." : "This vehicle has no escape system.";
    case "launch:fail-engine-out":
    case "launch:fail-rtls-tal": {
      if (s.mode !== "ascent" || f.phase === "pad") return "Engine failures are triggered in flight, after liftoff.";
      const n = id === "launch:fail-rtls-tal" ? 3 : engineCount(s.spec);
      f.opt.failure = { t: f.t + 0.2, thrustFrac: (n - 1) / n, label: "engine out" };
      s.alertT = f.t;
      if (id === "launch:fail-rtls-tal") return f.t < 260 ? "Engine out: abort mode = RTLS (return to launch site) if still on the first stage." : "Engine out: abort mode = TAL / ATO (abort past the Atlantic or to orbit). The sim flies on with reduced thrust.";
      return `Engine out: one of ${n} engines lost. The sim flies on with ${(100 * (n - 1) / n).toFixed(0)}% thrust: watch whether it still reaches orbit.`;
    }
  }
  return "";
}

/* ---------------------------------------------------- stepping ---------------------------------------------------- */

function drainFlightEvents(s: Session) {
  const f = s.flight;
  while (s.evIdx < f.events.length) {
    const e = f.events[s.evIdx++];
    if (e.id === "orbit-reached" || e.id === "failure") continue;
    let step = EVENT_STEP[e.id];
    if (e.id === "stage-sep" || e.id === "booster-sep") {
      note(s, e.t, "stage-sep", "launch:step-meco", e.info);
      s.current = "launch:step-stage-sep"; s.seen.add("launch:step-meco"); s.seen.add(step); s.sepT = e.t;
      if (!s.booster) spawnBooster(s, e.id === "booster-sep" ? "side" : "core");
      continue;
    }
    note(s, e.t, e.id, step, e.info);
  }
  if (s.sepT >= 0 && s.s2T < 0 && f.t > s.sepT + 6 && f.stage > 0 && f.phase === "ascent") { s.s2T = f.t; note(s, f.t, "s2-burn", "launch:step-s2-burn"); EVENT_LABEL["s2-burn"] = "Second-stage burn"; }
  if (f.phase === "circ" && !s.seen.has("launch:step-circularisation")) { s.seen.add("launch:step-circularisation"); s.current = "launch:step-circularisation"; s.log.push({ t: f.t, label: "Circularisation burn", step: s.current }); s.banner = "Circularisation burn"; s.bannerT = 3.5; }
  const fl = f.opt.failure;
  if (fl && s.alertT == null && f.t >= fl.t && f.liftoffT >= 0) { s.alertT = f.t; s.banner = "CAUTION: thrust loss"; s.bannerT = 6; }
}

function spawnBooster(s: Session, kind: "core" | "side") {
  const f = s.flight;
  if (!s.spec.recovery || f.opt.landing === "expendable") return;
  const b = boosterFromFlight(f, kind);
  if (!b) return;
  s.booster = b; s.boosterKind = kind; s.bEvIdx = 0; s.trailN = 0; s.trailT = 0;
}

function drainBoosterEvents(s: Session) {
  const b = s.booster;
  if (!b) return;
  while (s.bEvIdx < b.events.length) {
    const e = b.events[s.bEvIdx++];
    const st = BOOSTER_STEP[e.id];
    note(s, s.flight.t, e.id, st, e.info);
  }
  if (b.result && !s.seen.has("launch:step-landing")) { s.seen.add("launch:step-landing"); s.current = "launch:step-landing"; s.log.push({ t: s.flight.t, label: b.result.ok ? "Booster landed" : "Booster lost", step: s.current }); s.banner = b.result.ok ? "BOOSTER LANDED" : "Booster lost"; s.bannerT = 5; }
}
function drainCapsuleEvents(s: Session) {
  const c = s.capsule;
  if (!c) return;
  while (s.cEvIdx < c.events.length) {
    const e = c.events[s.cEvIdx++];
    note(s, c.t, e.id, CAPSULE_STEP[e.id], e.info);
    if (e.id === "capsule-entry") s.seen.add("launch:step-heat-shield");
  }
  if (c.result && s.mode === "capsule") {
    const ocean = c.spec.landing === "ocean" && !c.escape;
    s.seen.add(ocean ? "launch:step-splashdown" : "launch:step-recovery"); s.current = ocean ? "launch:step-splashdown" : "launch:step-recovery";
    s.mode = "ended";
    s.ended = c.result.ok
      ? { ok: true, title: c.escape ? "Crew safe: escape successful" : ocean ? "Splashdown!" : "Touchdown!", detail: c.result.reason }
      : { ok: false, title: "Capsule lost", detail: c.result.reason };
  }
}

const SUB = 0.1;
export function advance(s: Session, dtReal: number) {
  if (s.bannerT > 0) s.bannerT -= dtReal;
  if (s.paused || s.mode === "ended") return;
  dtReal = Math.min(dtReal, 0.1);
  const sc = s.warp * s.slow;
  if (s.mode === "prelaunch") return advancePre(s, dtReal, sc);
  if (s.mode === "ascent") {
    const f = s.flight;
    const coasting = f.phase === "coast" && !f.result;
    s.coastCompress = coasting;
    s.warpNote = coasting ? "coast compressed x120" : "";
    const simDt = dtReal * sc * (coasting ? 120 : 1);
    const h0 = coasting ? 2 : SUB;
    const n = Math.max(1, Math.min(60, Math.ceil(simDt / h0)));
    const h = simDt / n;
    for (let i = 0; i < n && !f.result; i++) step(f, h);
    if (f.t >= 0 && s.clock < 0) s.clock = 0;
    drainFlightEvents(s);
    histPush(s.hist, f);
    if (s.booster) {
      const b = s.booster;
      const bdt = dtReal * sc;
      const bn = Math.max(1, Math.ceil(bdt / SUB));
      for (let i = 0; i < bn && !b.result; i++) stepBooster(b, bdt / bn);
      drainBoosterEvents(s);
      s.trailT += bdt;
      if (s.trailT > 2 && s.trailN < TRAIL_N) { s.trailT = 0; s.trail[s.trailN * 2] = b.x; s.trail[s.trailN * 2 + 1] = b.y; s.trailN++; }
    }
    if (f.result && !s.orbitSent) {
      s.orbitSent = true;
      if (f.result.ok) finishOrbit(s);
    }
  } else if (s.mode === "capsule" && s.capsule) {
    const c = s.capsule;
    const fast = c.phase === "coast" && c.alt > 135000;
    const simDt = dtReal * sc * (fast ? 150 : 1);
    s.coastCompress = fast; s.warpNote = fast ? "coast compressed x150" : "";
    const h0 = fast ? 2 : SUB;
    const n = Math.max(1, Math.min(80, Math.ceil(simDt / h0)));
    for (let i = 0; i < n && !c.result; i++) stepCapsule(c, simDt / n);
    drainCapsuleEvents(s);
    // keep the ascent flight's booster alive during an escape so the player sees the rocket go on
    if (s.booster && !s.booster.result) stepBooster(s.booster, dtReal * sc);
  } else if (s.mode === "glide" && s.glide) {
    const g = s.glide;
    stepGlide(g, dtReal * sc * 4);
    while (s.gEvIdx < g.events.length) {
      const e = g.events[s.gEvIdx++];
      const stepId = e.id === "shuttle-glide" ? "launch:step-shuttle-glide" : e.id === "shuttle-landing" ? "launch:step-shuttle-landing" : e.id === "blackout" ? "launch:step-blackout" : undefined;
      note(s, e.t, e.id, stepId);
    }
    if (g.done) { s.mode = "ended"; s.ended = { ok: true, title: "Wheels stopped", detail: "The orbiter glided to a landing without engines. The profile here is a scripted reference trajectory, not a free-flight simulation." }; }
  }
}

function advancePre(s: Session, dtReal: number, sc: number) {
  const target = MILESTONES[s.msIdx].t;
  if (s.clock < target && !s.holdAtMilestone) {
    // fast-forward to this milestone in about 1.6 s of real time
    const rate = Math.max(60, (target - s.clock) / 1.2);
    s.clock = Math.min(target, s.clock + rate * dtReal * Math.max(1, sc));
    if (s.clock >= target) {
      s.holdAtMilestone = true; s.dwell = 0;
      s.current = MILESTONES[s.msIdx].id; s.seen.add(s.current);
      s.log.push({ t: target, label: "Step reached", step: s.current });
    }
    return;
  }
  if (s.holdAtMilestone) {
    if (s.current === "launch:step-go-no-go-poll" && s.pollN < POLL_STATIONS.length) { s.dwell += dtReal; if (s.dwell > 0.45) { s.dwell = 0; s.pollN++; } }
    if (s.auto) {
      s.dwell += dtReal;
      if (s.dwell > 6 && !(s.current === "launch:step-go-no-go-poll" && s.pollN < POLL_STATIONS.length)) { nextMilestone(s); }
    }
    return;
  }
  // final count: -600 .. -6 (compressed to -60), then flight starts at -6
  if (s.msIdx === MILESTONES.length - 1) {
    const rate = s.clock < -60 ? 90 : 1;
    s.clock += dtReal * sc * rate;
    const c = Math.ceil(-s.clock);
    if (s.clock >= -60 && s.clock < -6 && c !== s.lastCue) s.lastCue = c;
    if (s.clock >= -6) {
      beginFlight(s);
      s.seen.add("launch:step-engine-ignition");
    }
  }
}

function finishOrbit(s: Session) {
  const f = s.flight;
  const o = f.orbit;
  s.current = "launch:step-payload-sep"; s.seen.add(s.current);
  s.log.push({ t: f.t, label: `Orbit ${o.perigeeKm.toFixed(0)} x ${o.apogeeKm.toFixed(0)} km`, step: s.current });
  s.banner = "ORBIT REACHED"; s.bannerT = 6;
  if (typeof window !== "undefined") {
    const inc = P.inclinationFromAzimuth(f.opt.latDeg, f.opt.azDeg);
    window.dispatchEvent(new CustomEvent("apsis:orbit-reached", { detail: { altKm: (o.perigeeKm + o.apogeeKm) / 2, incDeg: inc, ecc: o.e, vehicle: s.spec.id } }));
  }
}

export function canReturn(s: Session) {
  return s.mode === "ascent" && !!s.flight.result?.ok && (!!s.spec.capsule || !!s.spec.shuttleGlide);
}
/** Start the return to Earth from orbit (capsule or Shuttle glide). */
export function startReturn(s: Session) {
  if (!canReturn(s)) return false;
  const altKm = (s.flight.orbit.perigeeKm + s.flight.orbit.apogeeKm) / 2;
  if (s.spec.shuttleGlide) {
    s.glide = createGlide(); s.gEvIdx = 0; s.mode = "glide";
    s.current = "launch:step-shuttle-deorbit"; s.seen.add(s.current);
    note(s, 0, "shuttle-glide", "launch:step-shuttle-glide");
    return true;
  }
  const cs = capsuleById[s.spec.capsule!];
  s.capsule = createCapsuleFromOrbit(cs, Math.max(150, altKm), 30);
  deorbit(s.capsule); s.cEvIdx = 0; s.mode = "capsule";
  return true;
}

/** Instantly run the rest of the ascent (for tests and "skip to orbit"). */
export function fastForward(s: Session, maxSteps = 100000) {
  if (s.mode === "prelaunch") { startFinalCount(s); beginFlight(s); }
  let k = 0;
  const was = s.paused; s.paused = false;
  while (s.mode === "ascent" && !s.flight.result && k++ < maxSteps) advance(s, 0.1);
  s.paused = was;
}

/* ---------------------------------------------------- mission context ---------------------------------------------------- */
import type { MissionCtx } from "./missions.ts";
export function missionContext(s: Session): MissionCtx {
  const f = s.flight;
  const ok = !!f.result?.ok;
  const inc = P.inclinationFromAzimuth(f.opt.latDeg, f.opt.azDeg);
  const planeErr = P.planeAngle(inc, P.planeErrorDeg(s.planeOffsetMin / 60));
  return {
    orbitOk: ok, perigeeKm: f.orbit.perigeeKm, targetKm: f.opt.targetAltKm, qMaxPa: f.qMax, gravityLossMps: f.dvGravity, incDeg: inc, planeErrDeg: planeErr,
    payloadKg: f.opt.payload, liftoffMassKg: s.spec.stages.reduce((a, st) => a + st.dry + st.prop + (st.boosters ? st.boosters.dry + st.boosters.prop : 0), 0) + f.opt.payload,
    capsuleOk: s.capsule?.result?.ok === true && s.aborted, abortDelayS: s.abortDelay, peakG: s.capsule?.peakG,
    boosterOk: s.booster?.result?.ok === true, touchdownMps: s.booster?.result?.vTouch, missM: s.booster?.result?.miss,
  };
}
export { createBooster };

/** Fire a queued trigger as soon as the flight state allows it. Returns true when it was applied (or can never apply). */
export function fireWhenReady(s: Session, id: string, say: (m: string) => void): boolean {
  if (s.mode === "ended") return true;
  const f = s.flight;
  if (id === "launch:fail-weather-scrub") { if (s.mode === "prelaunch") { say(trigger(s, id)); return true; } return false; }
  if (id === "launch:fail-pad-abort") {
    if (s.mode === "prelaunch" && !(s.msIdx === MILESTONES.length - 1 && !s.holdAtMilestone)) return false;
    if (s.mode === "ascent" && f.alt < 200 && f.t > -6) { say(trigger(s, id)); return true; }
    return s.mode === "ascent" && f.alt >= 200;
  }
  if (s.mode !== "ascent") return false;
  if (id === "launch:fail-les") { if (f.liftoffT >= 0 && f.t > f.liftoffT + 20) { say(trigger(s, id)); return true; } return false; }
  if (f.liftoffT >= 0 && f.t > f.liftoffT + 25) { say(trigger(s, id)); return true; }
  return false;
}
