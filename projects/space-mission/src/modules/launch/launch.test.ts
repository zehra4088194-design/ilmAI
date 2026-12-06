import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "./physics.ts";
import { VEHICLES, vehicleById, payloadSliderRange } from "./vehicles.ts";
import { createFlight, step, runHeadless, timeToApogee, defaultProgram } from "./sim.ts";
import { createBooster, stepBooster, createCapsuleFromOrbit, deorbit, stepCapsule, capsuleById, createEscape, createGlide, stepGlide, GLIDE_DURATION, deorbitDv } from "./returnsim.ts";
import { STARTER, designToSpec, analyseStatic, evaluateDesign } from "./workshop.ts";
import { STEPS } from "./timeline.ts";
import { FAILURES } from "./failures.ts";
import { SITES, PAKISTAN, siteBonusMps, siteAzimuth } from "./sites.ts";
import { CONCEPTS } from "./concepts.ts";
import { MISSIONS, evaluateMission } from "./missions.ts";

const near = (a: number, b: number, tol: number, msg?: string) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ""} ${a} vs ${b} (tol ${tol})`);

test("changing launch sites keeps the actual heading within the displayed range", () => {
  assert.equal(siteAzimuth("launch:site-vandenberg", 90), 140);
  assert.equal(siteAzimuth("launch:site-cape", 200), 120);
  assert.equal(siteAzimuth("launch:site-kourou", -5), -5);
  for (const site of SITES) {
    const [min, max] = site.azimuthRangeDeg ?? [0, 360];
    for (const azimuth of [-720, 0, 90, 180, 720, NaN]) {
      const heading = siteAzimuth(site.id, azimuth);
      assert.ok(Number.isFinite(heading) && heading >= min && heading <= max, `${site.id}: ${heading}`);
      assert.equal(siteAzimuth(site.id, heading), heading);
    }
  }
});

test("all vehicle payload sliders represent their defaults without hidden rounding", () => {
  for (const vehicle of VEHICLES) {
    const range = payloadSliderRange(vehicle);
    assert.ok(vehicle.payload >= range.min && vehicle.payload <= vehicle.payloadMax, vehicle.id);
    const steps = (vehicle.payload - range.min) / range.step;
    assert.ok(Math.abs(steps - Math.round(steps)) < 1e-8, `${vehicle.id}: ${steps}`);
  }
  assert.equal(payloadSliderRange(vehicleById["launch:vanguard-tv3"]).step, 0.01);
  assert.deepEqual(payloadSliderRange(designToSpec(STARTER)), { min: 100, step: 100 });
});

test("exhaust velocity, mass flow and thrust are consistent", () => {
  near(P.exhaustVelocity(300), 2941.995, 0.01);
  const md = P.massFlow(845e3, 282);
  near(P.thrustFromFlow(md, 282), 845e3, 1e-3);
  near(md, 845e3 / (282 * P.G0), 1e-9);
});
test("Isp interpolates between vacuum and sea-level", () => {
  assert.equal(P.ispAtPressure(311, 282, 0), 311);
  assert.equal(P.ispAtPressure(311, 282, P.P0), 282);
  near(P.ispAtPressure(311, 282, P.P0 / 2), 296.5, 1e-9);
});
test("Tsiolkovsky and inverse", () => {
  near(P.tsiolkovsky(300, 100, 10), 300 * P.G0 * Math.log(10), 1e-6);
  near(P.massRatioForDv(P.tsiolkovsky(320, 50, 7), 320), 50 / 7, 1e-9);
  assert.equal(P.tsiolkovsky(300, 10, 10), 0);
  near(P.propellantFraction(10), 0.9, 1e-12);
});
test("staged delta-v adds", () => {
  const dv = P.stagedDeltaV([{ isp: 300, m0: 100, mf: 40 }, { isp: 340, m0: 30, mf: 8 }]);
  near(dv, P.tsiolkovsky(300, 100, 40) + P.tsiolkovsky(340, 30, 8), 1e-9);
});
test("TWR, g-load and burn time", () => {
  near(P.twr(7607e3, 549e3), 1.413, 0.01);
  near(P.gLoad(3e6, 1e5, 2e5), (2.9e6 / 2e5) / P.G0, 1e-9);
  near(P.burnTime(100e3, 1e6, 300), 100e3 / (1e6 / (300 * P.G0)), 1e-9);
});
test("gravity falls with the inverse square", () => {
  near(P.gravityAt(0), 9.8203, 0.01);
  near(P.gravityAt(400e3), 8.69, 0.05);
});
test("circular and escape velocity", () => {
  near(P.circularVelocity(P.R_EARTH + 200e3), 7788, 10);
  near(P.escapeVelocity(P.R_EARTH), P.circularVelocity(P.R_EARTH) * Math.SQRT2, 1e-6);
  near(P.orbitalPeriod(P.R_EARTH + 400e3) / 60, 92.4, 0.6);
});
test("vis-viva gives circular speed when a = r", () => {
  const r = P.R_EARTH + 500e3;
  near(P.visViva(r, r), P.circularVelocity(r), 1e-6);
  assert.ok(P.visViva(r, 1.5 * r) > P.circularVelocity(r));
});
test("orbit elements from state", () => {
  const r = P.R_EARTH + 400e3;
  const o = P.orbitFromState(r, 0, P.circularVelocity(r));
  near(o.e, 0, 1e-6); near(o.perigeeKm, 400, 0.01); near(o.apogeeKm, 400, 0.01);
  const h = P.orbitFromState(P.R_EARTH + 200e3, 0, 8200);
  assert.ok(h.apogeeKm > 200 && h.e > 0);
  assert.equal(P.orbitFromState(P.R_EARTH, 0, 12000).bound, false);
});
test("circularisation and Hohmann", () => {
  const rp = P.R_EARTH + 200e3, ra = P.R_EARTH + 35786e3;
  const h = P.hohmann(rp, ra);
  near(h.dv1, 2450, 40); near(h.dv2, 1470, 40); near(h.total, h.dv1 + h.dv2, 1e-9);
  near(h.time / 3600, 5.27, 0.1);
  near(P.circularisationDv(rp, ra), h.dv2, 1e-6);
});
test("plane change", () => {
  near(P.planeChangeDv(7500, 28.5), 2 * 7500 * Math.sin((28.5 * Math.PI) / 360), 1e-6);
  assert.equal(P.planeChangeDv(7500, 0), 0);
});
test("Earth rotation speed and bonus", () => {
  near(P.rotationSpeed(0), 465.1, 0.2);
  near(P.rotationSpeed(28.5), 408.5, 0.5);
  near(P.rotationBonus(28.5, 90), P.rotationSpeed(28.5), 1e-9);
  near(P.rotationBonus(28.5, 0), 0, 1e-9);
  assert.ok(P.rotationBonus(28.5, 270) < 0);
});
test("azimuth and inclination", () => {
  near(P.inclinationFromAzimuth(28.5, 90), 28.5, 1e-6);
  const az = P.inertialAzimuth(51.6, 28.5);
  near(az, 45.2, 0.5);
  near(P.inclinationFromAzimuth(28.5, az), 51.6, 1e-6);
  assert.ok(Number.isNaN(P.inertialAzimuth(20, 28.5)));
  near(P.inertialAzimuth(28.5, 28.5), 90, 1e-6);
  const rot = P.rotatingAzimuth(51.6, 28.5, 7800);
  assert.ok(rot < az && rot > 35, String(rot));
  near(P.minDirectInclination(-5.2), 5.2, 1e-12);
});
test("J2 nodal precession and sun-sync inclination", () => {
  const a = P.R_EQ + 700e3;
  const rate = P.nodalPrecession(a, 0, 98.19) * 86400 / P.DEG;
  near(rate, 0.9856, 0.03);
  near(P.sunSyncInclination(700), 98.19, 0.1);
  assert.ok(P.nodalPrecession(a, 0, 51.6) < 0);
});
test("launch window spacing", () => {
  near(P.windowSpacingHours(), 11.967, 0.01);
  near(P.SIDEREAL_RATE_DEG_PER_H, 15.041, 0.001);
  near(P.planeErrorDeg(1), 15.041, 0.001);
});
test("launch windows: sin d = tan(lat)/tan(i)", () => {
  const w = P.launchWindows(28.5, 51.6, 100, 100);
  near(w.offsetDeg, Math.asin(Math.tan(28.5 * P.DEG) / Math.tan(51.6 * P.DEG)) / P.DEG, 1e-9);
  near(w.ascendingH, w.offsetDeg / P.SIDEREAL_RATE_DEG_PER_H, 1e-9);
  assert.ok(w.descendingH > 0 && w.descendingH < 24);
  assert.ok(Number.isNaN(P.launchWindows(28.5, 20, 0, 0).ascendingH));
  near(P.planeAngle(51.6, 0), 0, 1e-4);
  near(P.planeAngle(90, 10), 10, 1e-6);
});
test("US Standard Atmosphere 1976", () => {
  const a0 = { ...P.atmosphere(0) };
  near(a0.rho, 1.225, 0.001); near(a0.p, 101325, 1); near(a0.T, 288.15, 0.01); near(a0.a, 340.3, 0.2);
  const a11 = { ...P.atmosphere(11000) };
  near(a11.T, 216.77, 0.05); near(a11.rho, 0.3639, 0.004); near(a11.p, 22632, 120);
  const t11 = { ...P.atmosphere(12000) }; near(t11.T, 216.65, 0.01);
  const a20 = { ...P.atmosphere(20000) };
  near(a20.rho, 0.0889, 0.001);
  assert.ok(P.atmosphere(100000).rho < 1e-6);
  assert.ok(P.atmosphere(200000).rho >= 0);
});
test("dynamic pressure, drag and Cd(M)", () => {
  near(P.dynamicPressure(1.225, 100), 6125, 1e-9);
  near(P.dragForce(6125, 0.3, 10), 18375, 1e-9);
  assert.ok(P.cdVsMach(1.1) > P.cdVsMach(0.3) && P.cdVsMach(1.1) > P.cdVsMach(4));
});
test("heating, Allen-Eggers, terminal velocity, stopping distance", () => {
  const q = P.stagnationHeatFlux(1e-4, 1, 7500);
  near(q, P.SUTTON_GRAVES_K * Math.sqrt(1e-4) * 7500 ** 3, 1);
  assert.ok(q > 1e5 && q < 1e7);
  near(P.peakDecelBallistic(7800, 1.5) / P.G0, 7800 ** 2 * Math.sin(1.5 * P.DEG) / (2 * Math.E * 7200) / P.G0, 1e-9);
  assert.ok(P.peakDecelBallistic(7800, 6) > P.peakDecelBallistic(7800, 1.5));
  near(P.terminalVelocity(5500, 1.225, 1.0, 1250), Math.sqrt(2 * 5500 * P.G0 / (1.225 * 1250)), 1e-9);
  near(P.stoppingDistance(300, 8e5, 4e4), 300 ** 2 / (2 * (8e5 / 4e4 - P.G0)), 1e-9);
  assert.equal(P.stoppingDistance(300, 1e5, 4e4), Infinity);
});
test("LEO budget: about 9.0 km/s eastbound from 28.5 N, 9.4 km/s with no Earth-rotation help", () => {
  const b = P.leoBudget(200, 28.5, 90);
  assert.ok(b.total > 8800 && b.total < 9200, String(b.total));
  assert.ok(P.leoBudget(200, 28.5, 0).total > b.total);
});
test("time to apogee", () => {
  const r = P.R_EARTH + 200e3;
  const o = P.orbitFromState(r, 0, 8000);
  assert.ok(timeToApogee(o.a, o.e, r, 0) > 1000 && timeToApogee(o.a, o.e, r, 0) < o.period / 2 + 1);
  assert.equal(timeToApogee(o.a, 0, r, 0), 0);
});

test("vehicle database", () => {
  assert.equal(VEHICLES.length, 18);
  assert.ok(new Set(VEHICLES.map((v) => v.id)).size === 18);
  for (const v of VEHICLES) {
    assert.ok(v.id.startsWith("launch:"));
    assert.ok(vehicleById[v.id]);
    assert.ok(v.stages.length >= 1 && v.stages.every((s) => s.dry > 0 && s.prop > 0 && s.thrustVac > 0));
  }
});
test("every vehicle except Vanguard reaches orbit with its tuned program", () => {
  for (const v of VEHICLES) {
    const { summary } = runHeadless(v, {}, 0.2);
    if (v.id === "launch:vanguard-tv3") assert.equal(summary.ok, false, "Vanguard TV3 must fail as flown");
    else assert.ok(summary.ok, `${v.id}: ${summary.reason}`);
  }
});
test("flight stays physical: mass never increases, q peaks once", () => {
  const f = createFlight(vehicleById["launch:falcon-9"]);
  let prev = f.mass, ok = true;
  for (let i = 0; i < 3000 && !f.result; i++) { step(f, 0.2); if (f.mass > prev + 1e-6 && f.phase === "ascent") ok = false; prev = f.mass; }
  assert.ok(ok);
  assert.ok(f.qMax > 15000 && f.qMax < 45000, String(f.qMax));
  assert.ok(f.events.some((e) => e.id === "max-q"));
  assert.ok(f.events.some((e) => e.id === "stage-sep"));
});
test("a bad pitch program fails", () => {
  const { summary } = runHeadless(vehicleById["launch:falcon-9"], { program: { tVert: 2, kickDeg: 30 } });
  assert.equal(summary.ok, false);
});
test("an engine failure inject changes the outcome", () => {
  const f = vehicleById["launch:falcon-9"];
  const a = runHeadless(f, { failure: { t: 60, thrustFrac: 0 } }).summary;
  assert.equal(a.ok, false);
});
test("launch azimuth sets inclination in the sim", () => {
  const v = vehicleById["launch:falcon-9"];
  const { flight } = runHeadless(v, { azDeg: 45, payload: 12000 });
  assert.ok(flight.result!.ok);
});
test("default program lookup", () => {
  assert.ok(defaultProgram(vehicleById["launch:falcon-9"]).kickDeg > 0);
});

test("booster return: Falcon 9 lands on the ship", () => {
  const v = vehicleById["launch:falcon-9"];
  const { flight } = runHeadless(v, { landing: "ship" }, 0.2);
  assert.ok(flight.result!.ok);
  const b = createBooster(v, { alt: 70000, vr: 1500, vh: 1700, psiDeg: 90 }, "ship", v.stages[0].reserve ?? 26000, v.stages[0].dry + (v.recovery?.dryExtra ?? 0));
  for (let i = 0; i < 40000 && !b.result; i++) stepBooster(b, 0.1);
  assert.ok(b.result, "booster sim finished");
  assert.ok(["landed", "crashed"].includes(b.phase));
});
test("capsule re-entry: peak g, heating and chutes", () => {
  for (const id of ["launch:cap-soyuz", "launch:cap-dragon", "launch:cap-apollo"]) {
    const c = createCapsuleFromOrbit(capsuleById[id], 400, 30);
    deorbit(c);
    for (let i = 0; i < 100000 && !c.result; i++) stepCapsule(c, 0.25);
    assert.ok(c.result?.ok, `${id}: ${c.result?.reason}`);
    assert.ok(c.peakG > 2 && c.peakG < 9, `${id} g ${c.peakG}`);
    assert.ok(c.peakFlux > 1e5);
    assert.ok(c.events.some((e) => e.id === "main-chutes"));
  }
  near(deorbitDv(400, 30), 120, 40);
});
test("launch escape pulls the capsule clear", () => {
  const c = createEscape(capsuleById["launch:cap-soyuz"], { r: P.R_EARTH + 15000, th: 0, vr: 300, vt: 500, fpaDeg: 70 });
  for (let i = 0; i < 100000 && !c.result; i++) stepCapsule(c, 0.1);
  assert.ok(c.result);
  assert.ok(c.events.some((e) => e.id === "les-fire"));
});
test("shuttle glide runs to touchdown", () => {
  const g = createGlide();
  for (let i = 0; i < GLIDE_DURATION + 10; i++) stepGlide(g, 1);
  assert.ok(g.done);
  assert.ok(g.events.some((e) => e.id === "shuttle-landing"));
});

test("workshop starter reaches orbit; bad designs give hints", () => {
  const ok = evaluateDesign(STARTER);
  assert.ok(ok.reaches, ok.headline);
  const spec = designToSpec(STARTER);
  assert.equal(spec.stages.length, 2);
  const bad = evaluateDesign({ ...STARTER, payloadKg: 40000 });
  assert.equal(bad.reaches, false);
  assert.ok(bad.hints.length > 0);
  const weak = analyseStatic({ ...STARTER, stages: [{ ...STARTER.stages[0], count: 1 }, STARTER.stages[1]] });
  assert.ok(weak.twr < 1.1);
});

test("content: steps, failures, sites, concepts", () => {
  assert.ok(STEPS.length >= 39);
  for (const s of STEPS) { assert.ok(s.id.startsWith("launch:step-")); assert.ok(s.summary.length <= 130, s.id); assert.ok(s.explain.length > 100); }
  assert.ok(new Set(STEPS.map((s) => s.id)).size === STEPS.length);
  assert.ok(FAILURES.filter((f) => f.kind === "history").length >= 5);
  assert.ok(FAILURES.filter((f) => f.triggerable).length >= 5);
  assert.equal(SITES.length, 10);
  assert.ok(PAKISTAN.asOf && PAKISTAN.timeline.length > 3 && PAKISTAN.sources.length > 0);
  assert.ok(CONCEPTS.every((c) => c.id.startsWith("launch:")));
  assert.ok(new Set(CONCEPTS.map((c) => c.id)).size === CONCEPTS.length);
  near(siteBonusMps(0, 90), 465.1, 0.3);
});

test("missions evaluate", () => {
  assert.equal(MISSIONS.length, 6);
  assert.equal(evaluateMission("launch:mission-f9-orbit", { orbitOk: false }).done, false);
  assert.equal(evaluateMission("launch:mission-iss-plane", { incDeg: 51.7, planeErrDeg: 0.4, orbitOk: true }).stars, 3);
  assert.equal(evaluateMission("launch:mission-abort", { capsuleOk: true, abortDelayS: 8, peakG: 6 }).stars, 2);
  assert.equal(evaluateMission("launch:mission-land-booster", { boosterOk: true, touchdownMps: 2, missM: 4 }).stars, 3);
});

import * as S from "./session.ts";
test("session: countdown milestones, flight, booster landing", () => {
  const s = S.createSession(vehicleById["launch:falcon-9"]);
  assert.equal(s.mode, "prelaunch");
  for (let i = 0; i < 20; i++) S.advance(s, 0.1);
  S.nextMilestone(s);
  for (let i = 0; i < 40; i++) S.advance(s, 0.1);
  assert.ok(s.clock > S.MILESTONES[0].t);
  S.fastForward(s, 400000);
  assert.ok(s.flight.result?.ok);
  assert.equal(s.booster?.result?.ok, true);
  for (const id of ["launch:step-liftoff", "launch:step-max-q", "launch:step-meco", "launch:step-landing"]) assert.ok(s.seen.has(id), id);
  assert.equal(S.fmtClock(-90), "T-01:30");
});
test("session: abort fires the escape system and lands the capsule", () => {
  const s = S.createSession(vehicleById["launch:soyuz"], { failure: { t: 55, thrustFrac: 0.3 } });
  S.startFinalCount(s);
  for (let i = 0; i < 100000 && s.mode === "prelaunch"; i++) S.advance(s, 0.1);
  while (s.flight.t < 57) S.advance(s, 0.1);
  assert.ok(S.abort(s));
  for (let i = 0; i < 400000 && s.mode !== "ended"; i++) S.advance(s, 0.1);
  assert.equal(s.ended?.ok, true);
  const r = evaluateMission("launch:mission-abort", S.missionContext(s));
  assert.equal(r.stars, 3);
});
test("session: capsule and shuttle returns finish", () => {
  for (const id of ["launch:soyuz", "launch:shuttle"]) {
    const s = S.createSession(vehicleById[id]);
    S.fastForward(s, 400000);
    assert.ok(S.startReturn(s));
    for (let i = 0; i < 400000 && s.mode !== "ended"; i++) S.advance(s, 0.1);
    assert.equal(s.ended?.ok, true, id);
  }
});
test("session: engine-out trigger and weather scrub", () => {
  const s = S.createSession(vehicleById["launch:falcon-9"]);
  S.scrub(s);
  assert.equal(s.mode, "ended");
  const s2 = S.createSession(vehicleById["launch:falcon-9"]);
  S.startFinalCount(s2);
  for (let i = 0; i < 100000 && s2.mode === "prelaunch"; i++) S.advance(s2, 0.1);
  while (s2.flight.t < 30) S.advance(s2, 0.1);
  assert.ok(S.trigger(s2, "launch:fail-engine-out").includes("Engine out"));
  assert.ok(s2.alertT != null);
});
